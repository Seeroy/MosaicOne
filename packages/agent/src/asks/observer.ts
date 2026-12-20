import { toLocale } from "@mosaic/i18n";
import { AsyncLocalStorage } from "node:async_hooks";
import { type Database, loadModuleScope, runAsUser } from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import type { AskDeclarations, FollowUp, JsonValue, MissingField } from "@mosaic/sdk";
import { budgetWindows } from "../budget.ts";
import { maybeHint } from "./hints.ts";
import { dailyCap, mayAskAgain, SHORT_GAP_MS } from "./policy.ts";
import { askHistory, createAsk, notifyAsk, readAskSettings, silentNow } from "./store.ts";
import { dayOfChoice, fillInputs, fillTemplate, present, recordValues } from "./template.ts";
import type { AskModules, AskPayload, AskSettings } from "./types.ts";

// The one short question after a record: a missing field first, otherwise something related

const LIFETIME_MS = 12 * 60 * 60 * 1000;
/** long enough for the chat to show the write itself; an answer still on its way holds the question longer */
const SEND_AFTER_MS = 2_000;
const SHOWN_VALUE = 80;

export interface Recorded {
  slug: string;
  tool: string;
  input: unknown;
  result: unknown;
  context: { userId: string; locale: string; timeZone: string };
}

export interface RecordSource extends AskModules {
  onRecord(listener: (record: Recorded) => Promise<void>): () => void;
}

const unprompted = new AsyncLocalStorage<true>();

/** What the owner writes while answering a question asks nothing further */
export const withoutQuestions = <T>(work: () => Promise<T>): Promise<T> =>
  unprompted.run(true, work);

interface Candidate {
  kind: "follow_up" | "missing";
  key: string;
  title: string;
  payload: AskPayload;
}

const isLater = (value: JsonValue | undefined, today: string): boolean =>
  typeof value === "string" && value.slice(0, 10) > today;

const shortened = (values: Record<string, JsonValue>): Record<string, JsonValue> =>
  Object.fromEntries(
    Object.entries(values).map(([name, value]) => [
      name,
      typeof value === "string" && value.length > SHOWN_VALUE
        ? `${value.slice(0, SHOWN_VALUE - 3)}...`
        : value,
    ]),
  );

function missingCandidate(
  record: Recorded,
  field: MissingField,
  values: Record<string, JsonValue>,
  now: Date,
): Candidate | null {
  if (field.after !== record.tool || present(values[field.field])) return null;
  if (field.unless.some((name) => present(values[name]))) return null;
  const language = toLocale(record.context.locale);
  const title = fillTemplate(field.question[language], shortened(values));
  const input = fillInputs(field.fill.input, values);
  if (title === null || Object.keys(input).length < Object.keys(field.fill.input).length)
    return null;
  return {
    kind: "missing",
    key: `${record.slug}.missing.${field.id}`,
    title,
    payload: {
      kind: "missing",
      tool: field.fill.tool,
      input,
      prompts: {},
      field: field.fill.field,
      answerType: field.input,
      choices: field.choices.map((choice) => ({
        label: choice.label[language],
        value: dayOfChoice(choice.value, record.context.timeZone, now),
      })),
    },
  };
}

function followUpCandidate(
  modules: AskModules,
  settings: AskSettings,
  record: Recorded,
  followUp: FollowUp,
  values: Record<string, JsonValue>,
  now: Date,
): Candidate | null {
  if (followUp.after !== record.tool) return null;
  const today = utcToLocal(now, record.context.timeZone).slice(0, 10);
  if (!followUp.ahead.every((name) => isLater(values[name], today))) return null;
  if (!followUp.when.every((name) => present(values[name]))) return null;
  if (followUp.unless.some((name) => present(values[name]))) return null;
  // only what is installed and on can be offered
  const target = modules.intakeTarget(record.slug, followUp.offer);
  if (!target || settings.mutedModules.includes(target.slug)) return null;
  const language = toLocale(record.context.locale);
  const title = fillTemplate(followUp.question[language], shortened(values));
  if (title === null) return null;
  return {
    kind: "follow_up",
    key: `${record.slug}.offer.${followUp.id}`,
    title,
    payload: {
      kind: "follow_up",
      source: record.slug,
      offer: followUp.offer,
      values: fillInputs(followUp.prefill, values),
      card: [],
      prompts: {},
    },
  };
}

function candidates(
  modules: AskModules,
  settings: AskSettings,
  record: Recorded,
  declared: AskDeclarations,
  now: Date,
): Candidate[] {
  const values = recordValues(record.input, record.result);
  const found = [
    ...(settings.missing
      ? declared.missing.map((field) => missingCandidate(record, field, values, now))
      : []),
    ...(settings.followUps
      ? declared.followUps.map((item) =>
          followUpCandidate(modules, settings, record, item, values, now),
        )
      : []),
  ];
  return found.filter((candidate) => candidate !== null);
}

/** Asks at most one thing about a record, or nothing; the record itself is saved already */
export async function askAfterRecord(
  prisma: Database,
  modules: AskModules,
  record: Recorded,
  now: Date = new Date(),
): Promise<string | null> {
  const { userId, locale, timeZone } = record.context;
  return runAsUser(userId, { type: "system" }, async () => {
    await loadModuleScope(prisma);
    const settings = await readAskSettings(prisma, userId);
    if (!settings.enabled || settings.mutedModules.includes(record.slug)) return null;
    if (await silentNow(prisma, userId, timeZone, now)) return null;
    const short = await askHistory(prisma, userId, { kinds: ["follow_up", "missing", "hint"] });
    const [latest] = short;
    if (latest && now.getTime() - latest.createdAt.getTime() < SHORT_GAP_MS) return null;
    const today = await prisma.agentAsk.count({
      where: {
        userId,
        kind: { in: ["follow_up", "missing", "hint"] },
        createdAt: { gte: budgetWindows("month", timeZone, now).dayStart },
      },
    });
    if (today >= dailyCap(settings.dailyLimit, short, now)) return null;

    const declared = modules.contribution(record.slug)?.asks;
    const found = declared ? candidates(modules, settings, record, declared, now) : [];
    for (const candidate of found) {
      if (settings.mutedKeys.includes(candidate.key)) continue;
      if (!mayAskAgain(await askHistory(prisma, userId, { key: candidate.key }), now)) continue;
      const id = await createAsk(prisma, {
        userId,
        kind: candidate.kind,
        key: candidate.key,
        moduleSlug: record.slug,
        title: candidate.title,
        payload: candidate.payload,
        expiresAt: new Date(now.getTime() + LIFETIME_MS),
      });
      await notifyAsk(
        prisma,
        { id, userId, title: candidate.title, body: "" },
        new Date(now.getTime() + SEND_AFTER_MS),
      );
      return id;
    }
    await maybeHint(prisma, userId, locale, settings, now);
    return null;
  });
}

/** Listens to the writes of the modules of a process; one record at a time, so the cap of the day holds */
export function askAboutRecords(
  prisma: Database,
  modules: RecordSource,
  log: (message: string) => void,
): () => void {
  let queue: Promise<unknown> = Promise.resolve();
  return modules.onRecord((record) => {
    if (unprompted.getStore()) return Promise.resolve();
    const next = queue.then(() => askAfterRecord(prisma, modules, record));
    queue = next.catch((error: unknown) => log(`question after ${record.tool}: ${String(error)}`));
    return queue.then(() => undefined);
  });
}
