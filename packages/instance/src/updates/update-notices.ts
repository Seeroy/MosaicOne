import { createHash } from "node:crypto";
import { type Database, runAsSystem } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import type { CatalogModule } from "@mosaic/module-pack/catalog";
import { ManifestSchema } from "@mosaic/sdk";
import { z } from "zod";
import { readSetting, writeSetting } from "../settings.ts";
import { catalogEntries, pulledModules } from "./catalog-state.ts";
import type { Updates } from "./env.ts";
import type { HubRelease } from "./hub-releases.ts";

const TEXTS = {
  ru: {
    hub: (version: string): string => `Вышла версия хаба ${version}`,
    hubBody: "Что нового: Настройки → О хабе",
    modules: "Есть обновления модулей",
    modulesBody: (names: string): string => `${names}\nОбновить: Настройки → Модули`,
    pulled: (name: string): string => `Модуль «${name}» убран из каталога`,
  },
  en: {
    hub: (version: string): string => `Hub version ${version} is out`,
    hubBody: "What is new: Settings, About the hub",
    modules: "Module updates are available",
    modulesBody: (names: string): string => `${names}\nUpdate: Settings, Modules`,
    pulled: (name: string): string => `The module "${name}" was pulled from the catalog`,
  },
} as const;

// what every administrator has been told; a removed notification must not come back the next day
const TOLD_KEY = "updates-told";
const MAX_TOLD = 500;
const ToldSchema = z.array(z.string());

interface State {
  hub: HubRelease | null;
  modules: CatalogModule[];
  pulled: Array<{ moduleId: string; name: Localized; reason: Localized }>;
}

type Localized = CatalogModule["name"];

interface Notice {
  key: string;
  title: string;
  body: string;
  critical?: boolean;
}

const hubKey = (release: HubRelease): string => `hub-update:${release.version}`;
const moduleKey = (module: CatalogModule): string =>
  `module-update:${module.slug}@${module.version}`;
const pulledKey = ({ moduleId }: { moduleId: string }): string => `module-pulled:${moduleId}`;

const digest = (text: string): string =>
  createHash("sha256").update(text).digest("hex").slice(0, 16);

async function currentState(prisma: Database, updates: Updates): Promise<State> {
  const { newer } = await updates.releases.read("again");
  const { value: index } = await updates.catalog.refresh();
  if (!index) return { hub: newer, modules: [], pulled: [] };
  const installed = await prisma.modulePackage.findMany();
  return {
    hub: newer,
    modules: catalogEntries(index, installed)
      .filter(({ state }) => state === "update")
      .map(({ module }) => module),
    pulled: pulledModules(index, installed).map(({ moduleId, reason }) => {
      const row = installed.find((item) => item.moduleId === moduleId);
      const manifest = ManifestSchema.safeParse(row?.manifest);
      const name = manifest.success ? manifest.data.name : { ru: moduleId, en: moduleId };
      return { moduleId, name, reason };
    }),
  };
}

function noticesOf({ hub, modules, pulled }: State, language: "ru" | "en"): Notice[] {
  const texts = TEXTS[language];
  const notices: Notice[] = pulled.map((item) => ({
    key: pulledKey(item),
    title: texts.pulled(item.name[language]),
    body: item.reason[language],
    critical: true,
  }));
  if (hub) {
    notices.push({ key: hubKey(hub), title: texts.hub(hub.version), body: texts.hubBody });
  }
  if (modules.length > 0) {
    notices.push({
      key: `module-updates:${digest(modules.map(moduleKey).toSorted().join(" "))}`,
      title: texts.modules,
      body: texts.modulesBody(
        modules.map(({ name, version }) => `${name[language]} ${version}`).join(", "),
      ),
    });
  }
  return notices;
}

/** Asks for newer versions and tells the administrators once about each; how many notices it made */
export async function checkUpdates(prisma: Database, updates: Updates): Promise<number> {
  return runAsSystem(async () => {
    const state = await currentState(prisma, updates);
    const told = await readSetting(prisma, TOLD_KEY, ToldSchema, []);
    const isNew = (key: string): boolean => !told.includes(key);
    const fresh: State = {
      hub: state.hub && isNew(hubKey(state.hub)) ? state.hub : null,
      modules: state.modules.filter((module) => isNew(moduleKey(module))),
      pulled: state.pulled.filter((item) => isNew(pulledKey(item))),
    };
    const administrators = await prisma.user.findMany({
      where: { role: "administrator", blockedAt: null },
      select: { id: true, language: true },
    });
    const { count } = await prisma.notification.createMany({
      data: administrators.flatMap(({ id: userId, language }) =>
        noticesOf(fresh, toLocale(language)).map(({ key, title, body, critical = false }) => ({
          userId,
          source: "core",
          dedupeKey: key,
          title,
          body,
          critical,
        })),
      ),
      skipDuplicates: true,
    });
    const now = [
      ...(fresh.hub ? [hubKey(fresh.hub)] : []),
      ...fresh.modules.map(moduleKey),
      ...fresh.pulled.map(pulledKey),
    ];
    if (now.length > 0) await writeSetting(prisma, TOLD_KEY, [...told, ...now].slice(-MAX_TOLD));
    return count;
  });
}
