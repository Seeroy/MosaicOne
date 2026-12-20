import { type Database, loadModuleScope, runAsUser } from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import { aiUnavailableReason } from "../prisma/ai-state.ts";
import { mayTalkToday } from "./policy.ts";
import { askHistory, createAsk, readAskSettings } from "./store.ts";
import { askTexts } from "./texts.ts";
import { type AskModules, EVENING_KEY, type Gap } from "./types.ts";

// The evening talk: one message with the brief inside it, never two

const LIFETIME_MS = 18 * 60 * 60 * 1000;

export interface TalkRequest {
  userId: string;
  now: Date;
  timeZone: string;
  language: string;
  /** the text of the evening brief when the owner gets one; the talk carries it */
  brief: string | null;
}

export interface Talk {
  /** the id of the question and of the notification that carries it */
  id: string;
  title: string;
  body: string;
}

const list = (title: string, lines: string[]): string =>
  lines.length === 0 ? "" : [title, ...lines.map((line) => `• ${line}`)].join("\n");

/** Null when there is no talk tonight: switched off, left alone after silence, or with nothing to ask */
export function composeTalk(
  prisma: Database,
  modules: AskModules,
  request: TalkRequest,
): Promise<Talk | null> {
  const { userId, now, timeZone, language } = request;
  return runAsUser(userId, { type: "system" }, async () => {
    await loadModuleScope(prisma);
    const settings = await readAskSettings(prisma, userId);
    if (!settings.enabled || !settings.evening) return null;
    if (!mayTalkToday(await askHistory(prisma, userId, { key: EVENING_KEY }), now, timeZone))
      return null;
    const expected = (
      await modules.expectations({
        userId,
        date: utcToLocal(now, timeZone).slice(0, 10),
        timeZone,
        locale: language,
      })
    ).filter((item) => !settings.mutedModules.includes(item.slug));
    const gaps: Gap[] = expected
      .filter((item) => !item.filled && modules.intakeTarget(item.slug, item.intake) !== null)
      .map(({ slug, intake, question }) => ({ slug, intake, question }));
    const filled = expected.flatMap((item) =>
      item.filled && item.summary !== undefined ? [item.summary] : [],
    );
    const ai = (await aiUnavailableReason(prisma, userId, timeZone, now)) === null;
    // without a model there is only the list, and an empty list asks nothing
    if (!ai && gaps.length === 0) return null;

    const texts = askTexts(language);
    const body = [
      request.brief ?? "",
      list(texts.filled, filled),
      list(
        texts.gaps,
        gaps.map((gap) => gap.question),
      ),
      ai ? texts.reply : texts.fill,
    ]
      .filter((part) => part !== "")
      .join("\n\n");
    const id = await createAsk(prisma, {
      userId,
      kind: "evening",
      key: EVENING_KEY,
      title: texts.evening,
      body,
      payload: { kind: "evening", gaps, filled, card: [], prompts: {} },
      expiresAt: new Date(now.getTime() + LIFETIME_MS),
    });
    return { id, title: texts.evening, body };
  });
}
