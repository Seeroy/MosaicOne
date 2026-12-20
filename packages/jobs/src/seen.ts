import type { Database } from "@mosaic/core";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "@mosaic/agent";

const TRACKING_PARAMS = new Set(["ref", "fbclid", "gclid", "yclid", "source"]);

/** The same page under a tracking suffix, a trailing slash or a `www.` is one item */
export function normalizeItemKey(raw: string): string {
  const text = raw.trim();
  try {
    const url = new URL(text);
    url.hash = "";
    for (const name of Array.from(url.searchParams.keys())) {
      if (name.startsWith("utm_") || TRACKING_PARAMS.has(name)) url.searchParams.delete(name);
    }
    url.hostname = url.hostname.replace(/^www\./, "");
    return url.toString().replace(/\/$/, "");
  } catch {
    return text.toLowerCase();
  }
}

export interface SeenScope {
  userId: string;
  jobId: string;
  /** the run that marks the items, so a failed run can take its marks back */
  jobRunId: string;
}

interface SeenItem {
  key: string;
  title?: string | undefined;
}

/** Splits the items into those never delivered by this job and those it already has; the new ones are marked as seen */
export async function markSeen(
  prisma: Database,
  scope: SeenScope,
  items: readonly SeenItem[],
): Promise<{ fresh: SeenItem[]; seen: SeenItem[] }> {
  const byKey = new Map<string, SeenItem>();
  for (const item of items) {
    const key = normalizeItemKey(item.key);
    if (key !== "" && !byKey.has(key)) byKey.set(key, { ...item, key });
  }
  const known = new Set(
    (
      await prisma.jobSeenItem.findMany({
        where: { jobId: scope.jobId, key: { in: [...byKey.keys()] } },
        select: { key: true },
      })
    ).map((row) => row.key),
  );
  const fresh = [...byKey.values()].filter((item) => !known.has(item.key));
  const seen = [...byKey.values()].filter((item) => known.has(item.key));
  if (fresh.length > 0) {
    await prisma.jobSeenItem.createMany({
      data: fresh.map((item) => ({
        userId: scope.userId,
        jobId: scope.jobId,
        jobRunId: scope.jobRunId,
        key: item.key,
        title: (item.title ?? "").slice(0, 300),
      })),
      skipDuplicates: true,
    });
  }
  return { fresh, seen };
}

/** A run that did not deliver gives its marks back, so the items are offered again next time */
export async function releaseSeen(prisma: Database, jobRunId: string): Promise<void> {
  await prisma.jobSeenItem.deleteMany({ where: { jobRunId } });
}

const KEEP_SEEN_DAYS = 180;

/** Old marks go: a link that has not come up for half a year may well be news again */
export async function pruneSeen(
  prisma: Database,
  jobId: string,
  now: Date = new Date(),
): Promise<void> {
  await prisma.jobSeenItem.deleteMany({
    where: { jobId, createdAt: { lt: new Date(now.getTime() - KEEP_SEEN_DAYS * 86_400_000) } },
  });
}

type Mark = (items: readonly SeenItem[]) => Promise<{ fresh: SeenItem[]; seen: SeenItem[] }>;

/** The tool a run gets for avoiding repeats, over whatever remembers them */
export function createSeenTool(mark: Mark): CoreTool {
  return defineCoreTool({
    name: "job_seen_check",
    label: { ru: "Отсеиваю уже присланное", en: "Skip what was already sent" },
    description:
      "Ask which of the items (articles, releases, posts) you are about to report this job has not delivered before. Pass each item's address or id as `key`. The answer lists `fresh` ones, which are now marked as delivered, and `seen` ones, which you must leave out. Call it before you write the answer.",
    kind: "read",
    input: z.object({
      items: z
        .array(
          z.object({
            key: z.string().trim().min(1).max(1000),
            title: z.string().trim().max(300).optional(),
          }),
        )
        .min(1)
        .max(100),
    }),
    run: async ({ items }) => {
      const { fresh, seen } = await mark(items);
      return { fresh: fresh.map((item) => item.key), seen: seen.map((item) => item.key) };
    },
  });
}

/** Over the marks of the job in the database; it marks only the items it reports as new */
export function createSeenTools(prisma: Database, scope: SeenScope): CoreTool[] {
  return [createSeenTool((items) => markSeen(prisma, scope, items))];
}
