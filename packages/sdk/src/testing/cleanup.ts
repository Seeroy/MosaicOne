import { KEY_PREFIX, runId } from "./control.ts";
import { docker, SERVICE_LABEL } from "./docker.ts";
import { CONTROL_PORT } from "./services.ts";

const containers = async (filter: string): Promise<string[]> => {
  const result = await docker(["ps", "--all", "--quiet", "--filter", `label=${filter}`]);
  return result.stdout.split("\n").filter((id) => id !== "");
};

export const testServicesExist = async (): Promise<boolean> =>
  (await containers(SERVICE_LABEL)).length > 0;

/** whether a run other than this one holds the shared services right now */
export async function testServicesUsedElsewhere(): Promise<boolean> {
  for (const id of await containers(`${SERVICE_LABEL}=redis`)) {
    const cli = ["exec", id, "redis-cli", "-p", `${CONTROL_PORT}`];
    const keys = await docker([...cli, "--scan", "--pattern", `${KEY_PREFIX}*`]);
    for (const key of keys.stdout.split("\n").filter((line) => line !== "")) {
      const owner = (await docker([...cli, "get", key])).stdout;
      if (owner !== "" && !owner.startsWith(`${runId()}:`)) return true;
    }
  }
  return false;
}

/** removes the test containers and everything in them, no other container carries their label */
export async function removeTestServices(): Promise<void> {
  const ids = await containers(SERVICE_LABEL);
  if (ids.length > 0) await docker(["rm", "--force", "--volumes", ...ids]);
}
