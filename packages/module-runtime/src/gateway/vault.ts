import { z } from "zod";
import { PermissionDenied } from "../permission-denied.ts";
import type { VaultSink } from "../vault/vault-sink.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { UserId } from "./params.ts";

const Name = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_.:-]{0,63}$/, "lowercase letters, digits and _ . : - up to 64");
const Value = z.string().min(1).max(16_384);
const Revision = z.uuid();
const Entry = { userId: UserId, name: Name };

function vaultOf({ grants, services }: GatewayContext): VaultSink {
  if (!grants.permissions.vault) {
    throw new PermissionDenied(`${grants.slug} has no permissions.vault`);
  }
  if (!services.vault) throw new PermissionDenied(`${grants.slug}: no vault in this process`);
  return services.vault;
}

/** the name goes to the audit log, the value never does */
async function noted(
  { grants, services }: GatewayContext,
  userId: string,
  action: "set" | "replace" | "delete",
  name: string,
): Promise<void> {
  await services.audit.access(grants, {
    userId,
    action: `vault.${action}`,
    resourceType: "module_secret",
    resourceName: name,
  });
}

export const VAULT_HANDLERS = {
  "vault.get": method(z.object(Entry), (gateway, { userId, name }) =>
    vaultOf(gateway).get(gateway.grants.slug, userId, name),
  ),
  "vault.set": method(z.object({ ...Entry, value: Value }), async (gateway, input) => {
    const { userId, name, value } = input;
    const entry = await vaultOf(gateway).set(gateway.grants.slug, userId, name, value);
    await noted(gateway, userId, "set", name);
    return entry;
  }),
  "vault.replace": method(
    z.object({ ...Entry, revision: Revision, value: Value }),
    async (gateway, input) => {
      const { userId, name, revision, value } = input;
      const vault = vaultOf(gateway);
      const entry = await vault.replace(gateway.grants.slug, userId, name, revision, value);
      if (entry) await noted(gateway, userId, "replace", name);
      return entry;
    },
  ),
  "vault.delete": method(z.object(Entry), async (gateway, { userId, name }) => {
    const gone = await vaultOf(gateway).delete(gateway.grants.slug, userId, name);
    if (gone) await noted(gateway, userId, "delete", name);
    return gone;
  }),
  "vault.names": method(
    z.object({ userId: UserId, prefix: z.string().max(64).default("") }),
    (gateway, { userId, prefix }) => vaultOf(gateway).names(gateway.grants.slug, userId, prefix),
  ),
  "vault.lease": method(z.object({ ...Entry, revision: Revision }), (gateway, input) =>
    vaultOf(gateway).lease(gateway.grants.slug, input.userId, input.name, input.revision),
  ),
  "vault.release": method(z.object({ ...Entry, lease: z.uuid() }), (gateway, input) =>
    vaultOf(gateway).release(gateway.grants.slug, input.userId, input.name, input.lease),
  ),
} satisfies Record<string, Handler>;
