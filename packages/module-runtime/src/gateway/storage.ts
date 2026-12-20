import type { JsonValue } from "@mosaic/sdk";
import { z } from "zod";
import { PermissionDenied } from "../permission-denied.ts";
import { boundUser } from "../user-binding.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { Json, Key, UserId } from "./params.ts";

/** a setting of the person is read for the user of the call; outside a call only the installation's are there */
async function settingValues(gateway: GatewayContext): Promise<Record<string, JsonValue>> {
  const { grants, services } = gateway;
  const userId = boundUser();
  const shared = await services.settings.stored(grants.slug);
  const own = userId === undefined ? {} : await services.settings.personal(grants.slug, userId);
  const values: Record<string, JsonValue> = {};
  for (const setting of grants.settings) {
    if (setting.type === "secret") {
      values[setting.key] = await secretOf(gateway, setting.key);
      continue;
    }
    const stored = setting.scope === "instance" ? shared : own;
    values[setting.key] = stored[setting.key] ?? setting.default ?? null;
  }
  return values;
}

/** a secret the manifest only lists in its permissions is the person's own */
async function secretOf(
  { grants, services }: GatewayContext,
  name: string,
): Promise<string | null> {
  const declared = grants.settings.find((setting) => setting.key === name);
  if (declared?.scope === "instance") return services.secrets.get(grants.slug, name);
  const userId = boundUser();
  return userId === undefined ? null : services.secrets.personal(grants.slug, userId, name);
}

export const STORAGE_HANDLERS = {
  "kv.get": method(
    z.object({ userId: UserId, key: Key }),
    ({ grants, services }, { userId, key }) => services.kv.get(grants.slug, userId, key),
  ),
  "kv.set": method(
    z.object({ userId: UserId, key: Key, value: Json }),
    async ({ grants, services }, { userId, key, value }) => {
      await services.kv.set(grants.slug, userId, key, value);
    },
  ),
  "kv.delete": method(
    z.object({ userId: UserId, key: Key }),
    ({ grants, services }, { userId, key }) => services.kv.delete(grants.slug, userId, key),
  ),
  "kv.list": method(
    z.object({ userId: UserId, prefix: z.string().max(200).default("") }),
    ({ grants, services }, { userId, prefix }) => services.kv.list(grants.slug, userId, prefix),
  ),
  "config.get": method(z.object({ key: Key }), async (gateway, { key }) => {
    const values = await settingValues(gateway);
    return values[key] ?? null;
  }),
  "config.all": method(z.object({}), (gateway) => settingValues(gateway)),
  "secrets.get": method(z.object({ name: Key }), (gateway, { name }) => {
    const { grants } = gateway;
    // only what the manifest declared: a module cannot read the sealed values of another or guess at core names
    if (!grants.permissions.secrets.includes(name)) {
      throw new PermissionDenied(
        `${grants.slug} did not declare the secret ${name} in permissions.secrets`,
      );
    }
    return secretOf(gateway, name);
  }),
} satisfies Record<string, Handler>;
