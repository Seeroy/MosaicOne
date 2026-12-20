import { type Database, runAsSystem } from "@mosaic/core";
import { Logger } from "@nestjs/common";

// a host in a crash loop restarts every few seconds; the owner hears about it once in this window
const TELL_EVERY_MS = 10 * 60 * 1000;

const TEXTS = {
  ru: {
    title: (slug: string): string => `Модуль «${slug}» упал`,
    body: "Процесс модуля завершился и перезапускается. Подробности в журнале.",
  },
  en: {
    title: (slug: string): string => `The module "${slug}" crashed`,
    body: "The module's process exited and is being restarted. See the log.",
  },
} as const;

export interface CrashPorts {
  owners(): Promise<Array<{ id: string; language: string }>>;
  notify(userId: string, title: string, body: string): Promise<void>;
}

export const crashPorts = (prisma: Database): CrashPorts => ({
  owners: () =>
    runAsSystem(() =>
      // the installation is the administrators' to look after
      prisma.user.findMany({
        where: { role: "administrator", blockedAt: null },
        select: { id: true, language: true },
      }),
    ),
  notify: async (userId, title, body) => {
    await runAsSystem(() =>
      prisma.notification.create({ data: { userId, source: "core", title, body } }),
    );
  },
});

/** a fallen module host is logged as an error and the owner is notified */
export function hostCrashReporter(
  ports: CrashPorts,
  now: () => number = Date.now,
): (crash: { slug: string; exitCode: number | null }) => void {
  const told = new Map<string, number>();
  return ({ slug, exitCode }) => {
    const logger = new Logger(`mod:${slug}`);
    logger.error(`the host exited with code ${exitCode ?? "unknown"}, restarting`);
    const last = told.get(slug);
    if (last !== undefined && now() - last < TELL_EVERY_MS) return;
    told.set(slug, now());
    const tell = async (): Promise<void> => {
      for (const user of await ports.owners()) {
        const texts = user.language === "en" ? TEXTS.en : TEXTS.ru;
        await ports.notify(user.id, texts.title(slug), texts.body);
      }
    };
    void tell().catch((error: unknown) => logger.warn(`crash notice failed: ${String(error)}`));
  };
}
