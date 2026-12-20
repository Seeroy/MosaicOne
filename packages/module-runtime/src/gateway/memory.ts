import { z } from "zod";
import { PermissionDenied } from "../permission-denied.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { FileName, SharedPath, UserId } from "./params.ts";

const memoryPath = (slug: string, name: string | undefined): string =>
  name === undefined ? `modules/${slug}.md` : `modules/${slug}/${name}.md`;

function sharedMemory({ grants }: GatewayContext, need: "read" | "write"): void {
  const level = grants.permissions.memory.shared;
  if (level === "none" || (need === "write" && level !== "write")) {
    throw new PermissionDenied(`${grants.slug} has no permissions.memory.shared for ${need}`);
  }
}

export const MEMORY_HANDLERS = {
  "memory.read": method(
    z.object({ userId: UserId, name: FileName.optional() }),
    ({ grants, services }, { userId, name }) =>
      services.memory.read(userId, memoryPath(grants.slug, name)),
  ),
  "memory.write": method(
    z.object({ userId: UserId, content: z.string().max(200_000), name: FileName.optional() }),
    async ({ grants, services }, { userId, content, name }) => {
      await services.memory.write(
        userId,
        memoryPath(grants.slug, name),
        content,
        `module:${grants.slug}`,
      );
    },
  ),
  "memory.append": method(
    z.object({ userId: UserId, text: z.string().max(50_000), name: FileName.optional() }),
    async ({ grants, services }, { userId, text, name }) => {
      const path = memoryPath(grants.slug, name);
      const current = await services.memory.read(userId, path);
      const next =
        current === null || current === "" ? text : `${current.replace(/\n*$/, "")}\n${text}`;
      await services.memory.write(userId, path, next, `module:${grants.slug}`);
    },
  ),
  "memory.sharedRead": method(
    z.object({ userId: UserId, path: SharedPath }),
    (gateway, { userId, path }) => {
      sharedMemory(gateway, "read");
      return gateway.services.memory.read(userId, path);
    },
  ),
  "memory.sharedWrite": method(
    z.object({ userId: UserId, path: SharedPath, content: z.string().max(200_000) }),
    async (gateway, { userId, path, content }) => {
      sharedMemory(gateway, "write");
      const { grants, services } = gateway;
      await services.memory.write(userId, path, content, `module:${grants.slug}`);
      // the shared memory is the owner's, so every change a module makes to it is in the audit log
      await services.audit.note(grants.slug, grants.id, {
        userId,
        action: "memory.shared_write",
        details: { path },
      });
    },
  ),
} satisfies Record<string, Handler>;
