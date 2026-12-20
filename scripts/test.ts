import {
  removeTestServices,
  testServicesExist,
  testServicesUsedElsewhere,
} from "@mosaic/sdk/testing";

// bun run test [--changed] [--keep] [turbo flags]
// bun run test:down

const root = new URL("../", import.meta.url).pathname;
const args = Bun.argv.slice(2);

if (args.includes("--down")) {
  await removeTestServices();
  process.exit(0);
}

const changed = args.includes("--changed");
const keep = args.includes("--keep");
const passed = args.filter((arg) => arg !== "--changed" && arg !== "--keep");
const concurrency = process.env["MOSAIC_TEST_PACKAGES"] ?? "3";

process.env["MOSAIC_TEST_RUN"] = crypto.randomUUID();
// containers that were up before this run are left to expire on their own
const reused = await testServicesExist();

let interrupted = false;
let running: Bun.Subprocess | undefined;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => {
    interrupted = true;
    running?.kill(signal);
  });
}

async function run(command: readonly string[]): Promise<number> {
  if (interrupted) return 130;
  running = Bun.spawn([process.execPath, ...command], {
    cwd: root,
    env: { ...process.env },
    stdio: ["inherit", "inherit", "inherit"],
  });
  return running.exited;
}

let code = 1;
try {
  code = await run([
    "x",
    "turbo",
    "run",
    "test",
    // uncommitted changes and everything that depends on a changed package
    ...(changed ? ["--filter=...[HEAD]"] : []),
    ...(passed.some((arg) => arg.startsWith("--concurrency"))
      ? []
      : [`--concurrency=${concurrency}`]),
    ...passed,
  ]);
  // the tests of the root read docs and sources as files, so no change of theirs can be told from imports
  if (code === 0) code = await run(["test", "./scripts"]);
} finally {
  if (!keep && !reused && !(await testServicesUsedElsewhere())) await removeTestServices();
}
process.exit(interrupted ? 130 : code);
