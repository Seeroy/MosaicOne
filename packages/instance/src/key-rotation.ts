import { type Database, runAsSystem, SecretBox, toJson } from "@mosaic/core";
import { provisionSchema } from "@mosaic/module-runtime";
import type { Pool } from "pg";
import { z } from "zod";

export interface KeyRotation {
  /** values sealed again with the current key */
  resealed: number;
  /** `<table> <id>` of values neither key opens; they are left as they are */
  unreadable: string[];
  /** module roles that got the password of the current key */
  roles: number;
}

type Reseal = (where: string, sealed: string | null) => string | undefined;

const TelegramSchema = z.looseObject({ token: z.string().nullable() });
const VapidSchema = z.looseObject({ privateKey: z.string() });

async function resealOwnerRows(prisma: Database, reseal: Reseal): Promise<void> {
  for (const row of await prisma.aiProvider.findMany()) {
    const apiKeyEnc = reseal(`ai_provider ${row.id}`, row.apiKeyEnc);
    if (apiKeyEnc) await prisma.aiProvider.update({ where: { id: row.id }, data: { apiKeyEnc } });
  }
  for (const row of await prisma.user.findMany()) {
    const totpSecret = reseal(`user ${row.id}`, row.totpSecret);
    const totpPending = reseal(`user ${row.id}`, row.totpPending);
    if (totpSecret || totpPending) {
      await prisma.user.update({
        where: { id: row.id },
        data: { ...(totpSecret && { totpSecret }), ...(totpPending && { totpPending }) },
      });
    }
  }
  for (const row of await prisma.mcpServer.findMany()) {
    const values = reseal(`mcp_server ${row.id}`, row.values);
    const oauth = reseal(`mcp_server ${row.id}`, row.oauth);
    if (values || oauth) {
      await prisma.mcpServer.update({
        where: { id: row.id },
        data: { ...(values && { values }), ...(oauth && { oauth }) },
      });
    }
  }
  for (const row of await prisma.agentSkill.findMany()) {
    const values = reseal(`agent_skill ${row.id}`, row.values);
    if (values) await prisma.agentSkill.update({ where: { id: row.id }, data: { values } });
  }
  for (const row of await prisma.pushSubscription.findMany()) {
    const endpoint = reseal(`push_subscription ${row.id}`, row.endpoint);
    const keys = reseal(`push_subscription ${row.id}`, row.keys);
    if (endpoint || keys) {
      await prisma.pushSubscription.update({
        where: { id: row.id },
        data: { ...(endpoint && { endpoint }), ...(keys && { keys }) },
      });
    }
  }
}

async function resealVaults(prisma: Database, reseal: Reseal): Promise<void> {
  for (const row of await prisma.moduleVault.findMany()) {
    const { userId, moduleSlug, name } = row;
    const sealed = reseal(`module_vault ${moduleSlug}.${name}`, row.sealed);
    if (sealed) {
      await prisma.moduleVault.update({
        where: { userId_moduleSlug_name: { userId, moduleSlug, name } },
        data: { sealed },
      });
    }
  }
}

async function resealModuleSecrets(prisma: Database, reseal: Reseal): Promise<void> {
  for (const row of await prisma.moduleUserSecret.findMany()) {
    const { userId, moduleSlug, name } = row;
    const sealed = reseal(`module_user_secret ${moduleSlug}.${name}`, row.sealed);
    if (sealed) {
      await prisma.moduleUserSecret.update({
        where: { userId_moduleSlug_name: { userId, moduleSlug, name } },
        data: { sealed },
      });
    }
  }
}

async function resealInstanceRows(prisma: Database, reseal: Reseal): Promise<void> {
  for (const row of await prisma.moduleSecret.findMany()) {
    const { moduleSlug, name } = row;
    const sealed = reseal(`module_secret ${moduleSlug}.${name}`, row.sealed);
    if (sealed) {
      await prisma.moduleSecret.update({
        where: { moduleSlug_name: { moduleSlug, name } },
        data: { sealed },
      });
    }
  }
  const telegram = await prisma.appSetting.findUnique({ where: { key: "telegram.connection" } });
  const connection = TelegramSchema.safeParse(telegram?.value);
  if (telegram && connection.success) {
    const token = reseal(`app_setting ${telegram.key}`, connection.data.token);
    if (token) {
      const value = toJson({ ...connection.data, token });
      await prisma.appSetting.update({ where: { key: telegram.key }, data: { value } });
    }
  }
  const push = await prisma.appSetting.findUnique({ where: { key: "web_push.vapid" } });
  const vapid = VapidSchema.safeParse(push?.value);
  if (push && vapid.success) {
    const privateKey = reseal(`app_setting ${push.key}`, vapid.data.privateKey);
    if (privateKey) {
      const value = toJson({ ...vapid.data, privateKey });
      await prisma.appSetting.update({ where: { key: push.key }, data: { value } });
    }
  }
}

/** Safe to run again; api and worker must be stopped, or they may write with the old key meanwhile */
export async function rotateSecrets(
  prisma: Database,
  admin: Pool,
  keys: { current: string; previous: string },
): Promise<KeyRotation> {
  const box = new SecretBox(keys.current, keys.previous);
  const unreadable = new Set<string>();
  let resealed = 0;
  const reseal: Reseal = (where, sealed) => {
    if (sealed === null) return undefined;
    try {
      const opened = box.open(sealed);
      if (!opened.needsReencrypt) return undefined;
      resealed += 1;
      return box.seal(opened.plain);
    } catch {
      unreadable.add(where);
      return undefined;
    }
  };
  return runAsSystem(async () => {
    await resealOwnerRows(prisma, reseal);
    await resealVaults(prisma, reseal);
    await resealModuleSecrets(prisma, reseal);
    await resealInstanceRows(prisma, reseal);
    const packages = await prisma.modulePackage.findMany({ select: { slug: true } });
    for (const { slug } of packages) await provisionSchema(admin, keys.current, slug);
    return { resealed, unreadable: [...unreadable], roles: packages.length };
  });
}
