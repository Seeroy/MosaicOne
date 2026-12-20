import { type Database, runAsSystem, findAdministrator } from "@mosaic/core";
import { USER_SETTING } from "@mosaic/module-runtime";
import type { ModulePackage } from "@mosaic/db";
import { isOfficial, type SignatureStatus } from "@mosaic/module-runtime";
import { z } from "zod";
import { readSetting, writeSetting } from "./settings.ts";
import { readTheme, type Theme, ThemeSchema } from "./telemetry-choice.ts";

const ID_KEY = "instance-id";

/** A random id made at install, not the id of the machine, so it names the installation and nothing else */
async function instanceId(prisma: Database): Promise<string> {
  const stored = await readSetting(prisma, ID_KEY, z.uuid(), "");
  if (stored !== "") return stored;
  const created = crypto.randomUUID();
  await writeSetting(prisma, ID_KEY, created);
  return created;
}

const BUCKETS = ["0", "1-10", "11-100", "101-1000", "1000+"] as const;

/** Counts are sent in baskets so that the exact size of someone's notes is not known */
export function bucketOf(count: number): (typeof BUCKETS)[number] {
  if (count <= 0) return "0";
  if (count <= 10) return "1-10";
  if (count <= 100) return "11-100";
  if (count <= 1000) return "101-1000";
  return "1000+";
}

const ACCOUNT_BUCKETS = ["1", "2-5", "6-20", "21-100", "100+"] as const;

/** How many people use the hub goes in a basket too, so the exact size of a community is not known */
export function accountBucketOf(count: number): (typeof ACCOUNT_BUCKETS)[number] {
  if (count <= 1) return "1";
  if (count <= 5) return "2-5";
  if (count <= 20) return "6-20";
  if (count <= 100) return "21-100";
  return "100+";
}

export const ReportSchema = z.object({
  schema: z.literal(1),
  instance: z.object({
    id: z.string(),
    version: z.string(),
    install: z.string(),
    os: z.string(),
    arch: z.string(),
    bun: z.string(),
    cpus: z.number().int(),
    ramGb: z.number(),
    uptimeHours: z.number(),
  }),
  features: z.object({
    channels: z.array(z.string()),
    noAi: z.boolean(),
    providerKinds: z.array(z.string()),
    rolesFilled: z.array(z.string()),
    jobs: z.number().int(),
  }),
  modules: z.object({
    builtin: z.array(z.object({ id: z.string(), version: z.string() })),
    official: z.array(z.object({ id: z.string(), version: z.string() })),
    thirdParty: z.number().int(),
  }),
  volumes: z.object({
    conversations: z.string(),
    artifacts: z.string(),
    notes: z.string(),
    tasks: z.string(),
    /** accounts of the installation in a basket, never their names or an exact number */
    accounts: z.enum(ACCOUNT_BUCKETS),
  }),
  interface: z.object({
    language: z.string(),
    /** null until a browser has said which one it shows */
    theme: ThemeSchema.nullable(),
    /** shares of the owner's messages of the last 30 days by channel, in percent rounded to tens */
    channelShare: z.record(z.string(), z.number().int()),
  }),
  /** error answers of the api and failed agent and job runs of the last day by catalog code, without texts */
  errors: z.array(z.object({ code: z.string(), count: z.number().int() })),
});

export type Report = z.output<typeof ReportSchema>;

export interface HostFacts {
  version: string;
  /** docker, dokploy or bare */
  install: string;
  os: string;
  arch: string;
  bun: string;
  cpus: number;
  ramGb: number;
  uptimeHours: number;
  telegramEnabled: boolean;
}

async function tableCount(prisma: Database, table: "note" | "task"): Promise<number> {
  const schema = table === "note" ? "mod_notes" : "mod_tasks";
  try {
    let total = 0;
    // the policies of the tables show a database user that is not a superuser one account at a time
    for (const { id } of await runAsSystem(() => prisma.user.findMany({ select: { id: true } }))) {
      const rows = await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT set_config(${USER_SETTING}, ${id}, true)`;
        return tx.$queryRawUnsafe<Array<{ n: bigint }>>(
          `SELECT count(*) AS n FROM ${schema}.${table} WHERE user_id = '${id}'`,
        );
      });
      total += Number(rows[0]?.n ?? 0);
    }
    return total;
  } catch {
    // the module is not installed
    return 0;
  }
}

export const DAY_MS = 24 * 60 * 60 * 1000;
const SHARE_WINDOW_DAYS = 30;
const MAX_ERROR_CODES = 20;
// only codes of the catalog leave the hub; anything shaped otherwise might carry text
const CATALOG_CODE = /^[A-Z][A-Z0-9_]{2,63}$/;

export function sharesOf(counts: ReadonlyArray<readonly [string, number]>): Record<string, number> {
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  if (total === 0) return {};
  return Object.fromEntries(
    counts.map(([channel, count]) => [channel, Math.round((count / total) * 10) * 10]),
  );
}

export function topErrors(
  codes: ReadonlyArray<string | null>,
  counted: ReadonlyArray<readonly [string, number]> = [],
): Array<{ code: string; count: number }> {
  const counts = new Map<string, number>();
  const pairs = [...codes.map((code) => [code, 1] as const), ...counted];
  for (const [code, count] of pairs) {
    if (code !== null && CATALOG_CODE.test(code)) counts.set(code, (counts.get(code) ?? 0) + count);
  }
  return [...counts]
    .map(([code, count]) => ({ code, count }))
    .toSorted((a, b) => b.count - a.count || a.code.localeCompare(b.code))
    .slice(0, MAX_ERROR_CODES);
}

async function usageFacts(
  prisma: Database,
  now: Date,
  httpErrors: ReadonlyArray<readonly [string, number]>,
): Promise<{ channelShare: Record<string, number>; errors: Report["errors"] }> {
  const since = new Date(now.getTime() - DAY_MS);
  const where = { createdAt: { gte: since }, errorCode: { not: null } };
  const [channels, agentRuns, jobRuns] = await Promise.all([
    prisma.message.groupBy({
      by: ["channel"],
      where: {
        role: "user",
        createdAt: { gte: new Date(now.getTime() - SHARE_WINDOW_DAYS * DAY_MS) },
      },
      _count: { _all: true },
    }),
    prisma.agentRun.findMany({ where, select: { errorCode: true } }),
    prisma.jobRun.findMany({ where, select: { errorCode: true } }),
  ]);
  return {
    channelShare: sharesOf(channels.map((row) => [row.channel, row._count._all])),
    errors: topErrors(
      [...agentRuns, ...jobRuns].map((row) => row.errorCode),
      httpErrors,
    ),
  };
}

const CORE_PROVIDERS = new Set([
  "openai",
  "deepseek",
  "openrouter",
  "gptunnel",
  "speechkit",
  "custom",
  "anthropic",
  "anthropic-compatible",
  "gemini",
  "polza",
  "aitunnel",
  "proxyapi",
  "vsegpt",
  "cloudru",
  "yandex",
  "ollama",
]);

interface InstalledPackage {
  slug: string;
  version: string;
  trust: ModulePackage["trust"];
  signature: SignatureStatus;
  publisherKey: string | null;
}

/** Built-in and official packages are named, everyone else's only counted */
export function reportedModules(
  packages: readonly InstalledPackage[],
  keys?: readonly string[],
): Report["modules"] {
  const named = (rows: readonly InstalledPackage[]) =>
    rows.map((row) => ({ id: row.slug, version: row.version }));
  const builtin = packages.filter((row) => row.trust === "builtin");
  const official = packages.filter(
    (row) =>
      row.trust !== "builtin" &&
      isOfficial({ status: row.signature, publisherKey: row.publisherKey }, keys),
  );
  return {
    builtin: named(builtin),
    official: named(official),
    thirdParty: packages.length - builtin.length - official.length,
  };
}

/** A kind a third-party module brought would name the module, so it leaves only as "module" */
export function reportedProviderKinds(
  kinds: readonly string[],
  builtin: readonly string[],
): string[] {
  const named = kinds.map((kind) =>
    CORE_PROVIDERS.has(kind) || builtin.includes(kind.split(".")[0] ?? "") ? kind : "module",
  );
  return [...new Set(named)].toSorted();
}

/** The channels that were actually used lately, beside the ones the installation always has */
async function channelsInUse(prisma: Database, host: HostFacts, now: Date): Promise<string[]> {
  const since = new Date(now.getTime() - SHARE_WINDOW_DAYS * DAY_MS);
  const [miniApp, mcp] = await Promise.all([
    prisma.session.count({ where: { method: "miniapp", lastSeenAt: { gte: since } } }),
    prisma.apiToken.count({ where: { mcp: true, lastUsedAt: { gte: since } } }),
  ]);
  return [
    "web",
    ...(host.telegramEnabled ? ["telegram"] : []),
    ...(miniApp > 0 ? ["miniapp"] : []),
    ...(mcp > 0 ? ["mcp"] : []),
  ];
}

/** What a report takes from outside the database */
export interface ReportInputs {
  /** error answers of the api over the last day, from Redis */
  httpErrors?: ReadonlyArray<readonly [string, number]> | undefined;
  /** the theme the asking browser shows, so that a preview before the choice is already exact */
  theme?: Theme | undefined;
}

/** The exact report that the next send would carry: shown to the owner before anything is sent */
export async function buildReport(
  prisma: Database,
  host: HostFacts,
  inputs: ReportInputs = {},
): Promise<Report> {
  const id = await instanceId(prisma);
  return runAsSystem(async () => {
    const [
      users,
      accounts,
      providers,
      assignments,
      packages,
      jobs,
      conversations,
      artifacts,
      notes,
      tasks,
    ] = await Promise.all([
      findAdministrator(prisma),
      prisma.user.count(),
      prisma.aiProvider.findMany({ select: { kind: true } }),
      prisma.aiAssignment.findMany({ select: { role: true } }),
      prisma.modulePackage.findMany({
        where: { status: "active" },
        select: { slug: true, version: true, trust: true, signature: true, publisherKey: true },
      }),
      prisma.job.count(),
      prisma.conversation.count(),
      prisma.artifact.count({ where: { deletedAt: null, memoryPath: null } }),
      tableCount(prisma, "note"),
      tableCount(prisma, "task"),
    ]);
    const now = new Date();
    const usage = await usageFacts(prisma, now, inputs.httpErrors ?? []);
    const { builtin, official, thirdParty } = reportedModules(packages);
    return {
      schema: 1,
      instance: {
        id,
        version: host.version,
        install: host.install,
        os: host.os,
        arch: host.arch,
        bun: host.bun,
        cpus: host.cpus,
        ramGb: host.ramGb,
        uptimeHours: host.uptimeHours,
      },
      features: {
        channels: await channelsInUse(prisma, host, now),
        noAi: providers.length === 0,
        providerKinds: reportedProviderKinds(
          providers.map((row) => row.kind),
          [...builtin, ...official].map((row) => row.id),
        ),
        rolesFilled: [...new Set(assignments.map((row) => row.role))].toSorted(),
        jobs,
      },
      modules: { builtin, official, thirdParty },
      volumes: {
        conversations: bucketOf(conversations),
        artifacts: bucketOf(artifacts),
        notes: bucketOf(notes),
        tasks: bucketOf(tasks),
        accounts: accountBucketOf(accounts),
      },
      interface: {
        language: users?.language ?? "ru",
        theme: inputs.theme ?? (await readTheme(prisma)),
        channelShare: usage.channelShare,
      },
      errors: usage.errors,
    };
  });
}
