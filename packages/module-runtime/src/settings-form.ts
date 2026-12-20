import type { Database, SecretBox, Transaction } from "@mosaic/core";
import { type Manifest, optionValue, type Setting, type SettingOption } from "@mosaic/sdk";
import { z } from "zod";

export type SettingValue = string | number | boolean | string[];

export interface SettingField {
  key: string;
  type: Setting["type"];
  label: { ru: string; en: string };
  options: Array<{ value: string; label: { ru: string; en: string } }>;
  /** the stored value or the default of the manifest; always null for a secret */
  value: SettingValue | null;
  /** a value is saved; for a secret this is all the browser learns */
  set: boolean;
  scope: Setting["scope"];
}

/** who is looking: the settings of the installation are there for the administrator alone */
export interface SettingsReader {
  userId: string;
  administrator: boolean;
}

/** secrets declared only in permissions are listed too */
function fieldsOf(manifest: Manifest): Setting[] {
  const described = new Set(manifest.settingsSchema.map((setting) => setting.key));
  const bare = manifest.permissions.secrets
    .filter((name) => !described.has(name))
    .map((name): Setting => ({
      key: name,
      type: "secret",
      label: { ru: name, en: name },
      scope: "user",
    }));
  return [...manifest.settingsSchema, ...bare];
}

const visibleTo = (manifest: Manifest, reader: SettingsReader): Setting[] =>
  fieldsOf(manifest).filter((setting) => reader.administrator || setting.scope === "user");

export const isConfigurable = (manifest: Manifest, reader: SettingsReader): boolean =>
  visibleTo(manifest, reader).length > 0;

const text = z.string().max(2000);

function schemaOf(setting: Setting): z.ZodType<SettingValue> {
  switch (setting.type) {
    case "string":
      return text;
    case "number":
      return z.number();
    case "boolean":
      return z.boolean();
    case "time":
      return z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
    case "cron":
      return z.string().regex(/^\S+( \S+){4}$/);
    case "secret":
      return z.string().min(1).max(4000);
    case "select":
      return z.enum(setting.options.map(optionValue));
    case "multiselect":
      return z.array(z.enum(setting.options.map(optionValue)));
    default:
      return setting satisfies never;
  }
}

const StoredSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

interface Scoped {
  values: Map<string, unknown>;
  sealed: Set<string>;
}

const scoped = (
  values: ReadonlyArray<{ key: string; value: unknown }>,
  secrets: ReadonlyArray<{ name: string }>,
): Scoped => ({
  values: new Map(values.map((row) => [row.key, row.value])),
  sealed: new Set(secrets.map((row) => row.name)),
});

async function savedValues(
  prisma: Database,
  slug: string,
  userId: string,
): Promise<{ instance: Scoped; user: Scoped }> {
  const where = { moduleSlug: slug };
  const [shared, sharedSecrets, own, ownSecrets] = await Promise.all([
    prisma.moduleSetting.findMany({ where }),
    prisma.moduleSecret.findMany({ where, select: { name: true } }),
    prisma.moduleUserSetting.findMany({ where: { ...where, userId } }),
    prisma.moduleUserSecret.findMany({ where: { ...where, userId }, select: { name: true } }),
  ]);
  return { instance: scoped(shared, sharedSecrets), user: scoped(own, ownSecrets) };
}

const choiceOf = (option: SettingOption): SettingField["options"][number] =>
  typeof option === "string" ? { value: option, label: { ru: option, en: option } } : option;

export async function readSettingsForm(
  prisma: Database,
  slug: string,
  manifest: Manifest,
  reader: SettingsReader,
): Promise<SettingField[]> {
  const saved = await savedValues(prisma, slug, reader.userId);
  return visibleTo(manifest, reader).map((setting) => {
    const { values, sealed } = saved[setting.scope];
    const base = {
      key: setting.key,
      type: setting.type,
      label: setting.label,
      scope: setting.scope,
      options: "options" in setting ? setting.options.map(choiceOf) : [],
    };
    if (setting.type === "secret") return { ...base, value: null, set: sealed.has(setting.key) };
    // a value that no longer fits the schema of an updated module falls back to the default
    const kept = schemaOf(setting).safeParse(values.get(setting.key));
    const fallback = StoredSchema.safeParse(setting.default);
    return {
      ...base,
      value: kept.success ? kept.data : fallback.success ? fallback.data : null,
      set: kept.success,
    };
  });
}

interface SettingProblem {
  key: string;
  message: string;
}

export type SaveOutcome =
  | { saved: true; changed: string[] }
  | { saved: false; problems: SettingProblem[] };

interface Write {
  setting: Setting;
  value: SettingValue | null;
}

/** all or nothing: null forgets a value, a missing key stays, secrets are sealed before saving */
export async function saveSettings(
  prisma: Database,
  box: SecretBox,
  slug: string,
  manifest: Manifest,
  reader: SettingsReader,
  values: Record<string, SettingValue | null>,
): Promise<SaveOutcome> {
  // a setting of the installation does not exist for anyone but the administrator
  const fields = new Map(visibleTo(manifest, reader).map((setting) => [setting.key, setting]));
  const problems: SettingProblem[] = [];
  const writes: Write[] = [];
  for (const [key, value] of Object.entries(values)) {
    const setting = fields.get(key);
    if (!setting) {
      problems.push({ key, message: "unknown setting" });
      continue;
    }
    if (value === null) {
      writes.push({ setting, value });
      continue;
    }
    const parsed = schemaOf(setting).safeParse(value);
    if (parsed.success) writes.push({ setting, value: parsed.data });
    else problems.push({ key, message: `does not fit the type ${setting.type}` });
  }
  if (problems.length > 0) return { saved: false, problems };

  await prisma.$transaction(async (tx) => {
    for (const write of writes) {
      if (write.setting.scope === "instance") await saveShared(tx, box, slug, write);
      else await saveOwn(tx, box, { slug, userId: reader.userId }, write);
    }
  });
  return { saved: true, changed: writes.map(({ setting }) => setting.key) };
}

async function saveShared(
  tx: Transaction,
  box: SecretBox,
  slug: string,
  { setting, value }: Write,
): Promise<void> {
  const key = setting.key;
  if (setting.type === "secret") {
    if (value === null) {
      await tx.moduleSecret.deleteMany({ where: { moduleSlug: slug, name: key } });
      return;
    }
    const sealed = box.seal(String(value));
    await tx.moduleSecret.upsert({
      where: { moduleSlug_name: { moduleSlug: slug, name: key } },
      create: { moduleSlug: slug, name: key, sealed },
      update: { sealed },
    });
  } else if (value === null) {
    await tx.moduleSetting.deleteMany({ where: { moduleSlug: slug, key } });
  } else {
    await tx.moduleSetting.upsert({
      where: { moduleSlug_key: { moduleSlug: slug, key } },
      create: { moduleSlug: slug, key, value },
      update: { value },
    });
  }
}

async function saveOwn(
  tx: Transaction,
  box: SecretBox,
  { slug, userId }: { slug: string; userId: string },
  { setting, value }: Write,
): Promise<void> {
  const key = setting.key;
  const where = { userId, moduleSlug: slug };
  if (setting.type === "secret") {
    if (value === null) {
      await tx.moduleUserSecret.deleteMany({ where: { ...where, name: key } });
      return;
    }
    const sealed = box.seal(String(value));
    await tx.moduleUserSecret.upsert({
      where: { userId_moduleSlug_name: { ...where, name: key } },
      create: { ...where, name: key, sealed },
      update: { sealed },
    });
  } else if (value === null) {
    await tx.moduleUserSetting.deleteMany({ where: { ...where, key } });
  } else {
    await tx.moduleUserSetting.upsert({
      where: { userId_moduleSlug_key: { ...where, key } },
      create: { ...where, key, value },
      update: { value },
    });
  }
}
