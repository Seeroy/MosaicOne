import { Redis } from "ioredis";
import { z } from "zod";

export const MODULES_CHANNEL = "mosaic:modules";

export const ChangeSchema = z.object({
  slug: z.string(),
  // ready: the worker has started the host of an isolated module, the api may connect to it
  action: z.enum(["activate", "ready", "deactivate", "remove"]),
});
export type ModuleChange = z.output<typeof ChangeSchema>;

/** Tells every process that a package was installed, updated, switched off or removed */
export async function publishModuleChange(redisUrl: string, change: ModuleChange): Promise<void> {
  const redis = new Redis(redisUrl);
  try {
    await redis.publish(MODULES_CHANNEL, JSON.stringify(change));
  } finally {
    redis.disconnect();
  }
}
