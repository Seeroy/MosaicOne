import { createHash } from "node:crypto";
import { z } from "zod";

type ServiceName = "postgres" | "redis" | "s3";

export interface ServiceSpec {
  service: ServiceName;
  image: string;
  /** container ports that get a random port on localhost */
  ports: readonly number[];
  flags: readonly string[];
  /** starts the service in the background, the shell stays as the watchdog */
  boot: string;
}

export interface Service {
  name: string;
  /** the port on localhost behind a container port */
  port(inside: number): number;
}

/** every container of the tests carries it, nothing else does */
export const SERVICE_LABEL = "dev.mosaic.test";
const ALIVE = "/tmp/alive";

export const idleSeconds = (): number => Number(process.env["MOSAIC_TEST_IDLE_SECONDS"] ?? 300);

export interface DockerResult {
  code: number;
  stdout: string;
  stderr: string;
}

export async function docker(args: readonly string[]): Promise<DockerResult> {
  const child = Bun.spawn(["docker", ...args], { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, stdout: stdout.trim(), stderr: stderr.trim() };
}

export async function execIn(name: string, args: readonly string[]): Promise<string> {
  const result = await docker(["exec", name, ...args]);
  if (result.code !== 0) throw new Error(`${name}: ${result.stderr || result.stdout}`);
  return result.stdout;
}

/** postpones the moment a service nobody uses removes itself */
export const keepAlive = async (name: string): Promise<boolean> =>
  (await docker(["exec", name, "touch", ALIVE])).code === 0;

// a container that outlives a killed run removes itself, so cleanup needs no surviving process
const script = (boot: string): string => `
trap 'exit 0' TERM INT
touch ${ALIVE} && chmod 666 ${ALIVE}
${boot}
while [ $(( $(date +%s) - $(stat -c %Y ${ALIVE}) )) -lt ${idleSeconds()} ]; do sleep 5 & wait $!; done
`;

const runArgs = (spec: ServiceSpec): string[] => [
  "--rm",
  "--label",
  `${SERVICE_LABEL}=${spec.service}`,
  ...spec.ports.flatMap((port) => ["--publish", `127.0.0.1::${port}`]),
  ...spec.flags,
  "--entrypoint",
  "sh",
  spec.image,
  "-c",
  script(spec.boot),
];

const Ports = z.record(z.string(), z.array(z.object({ HostPort: z.string() })).nullable());

async function published(name: string): Promise<Service | null> {
  const result = await docker(["inspect", "--format", "{{json .NetworkSettings.Ports}}", name]);
  if (result.code !== 0) return null;
  const ports = Ports.parse(JSON.parse(result.stdout));
  return {
    name,
    port: (inside) => {
      const bound = ports[`${inside}/tcp`]?.[0]?.HostPort;
      if (bound === undefined) throw new Error(`${name} does not publish port ${inside}`);
      return Number(bound);
    },
  };
}

/** The running container of a spec, started when there is none; safe to call from many processes */
export async function ensureService(spec: ServiceSpec): Promise<Service> {
  // a changed spec gets a container of its own, the old one expires
  const digest = createHash("sha256")
    .update(JSON.stringify(runArgs(spec)))
    .digest("hex");
  const name = `mosaic-test-${spec.service}-${digest.slice(0, 8)}`;
  let failure = "";
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const [alive, service] = await Promise.all([keepAlive(name), published(name)]);
    if (alive && service) return service;
    const started = await docker(["run", "--detach", "--name", name, ...runArgs(spec)]);
    if (started.code !== 0) {
      failure = started.stderr;
      // another process is starting it, or a stopped one is still being removed
      const state = await docker(["inspect", "--format", "{{.State.Status}}", name]);
      if (state.stdout === "exited" || state.stdout === "created") {
        if (attempt > 10) await docker(["rm", "--force", name]);
      }
      await Bun.sleep(500);
    }
  }
  throw new Error(`could not start ${name}, is Docker running? ${failure}`);
}

export async function waitFor(check: () => Promise<boolean>, what: string): Promise<void> {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await check().catch(() => false)) return;
    await Bun.sleep(100);
  }
  throw new Error(`${what} did not become ready`);
}
