import type { AiRole, SetAiRoleData } from "@mosaic/api-client";
import type { ModelValue } from "@mosaic/ui/lib/model-options";
import { type PriceForm, toPriceBody, toPriceForm } from "./role-prices.ts";
import type { RoleKey } from "./roles.ts";
import { fromChoice, type ThinkingChoice, toChoice } from "./thinking.ts";

export interface RoleForm {
  choice: ModelValue | null;
  /** asked in this order when the chosen model does not answer */
  spares: readonly ModelValue[];
  overrides: AiRole["overrides"];
  windowText: string;
  thinking: ThinkingChoice;
  dailyLimit: string;
  prices: PriceForm;
}

const FIELDS = [
  "choice",
  "spares",
  "overrides",
  "windowText",
  "thinking",
  "dailyLimit",
  "prices",
] as const satisfies ReadonlyArray<keyof RoleForm>;

const NO_OVERRIDES: AiRole["overrides"] = {
  vision: null,
  search: null,
  pdf: null,
  audio: null,
  tools: null,
  reasoning: null,
  contextTokens: null,
};

const picked = ({ providerId, model }: ModelValue): ModelValue => ({ providerId, model });

/** Only what the owner edits: what the provider reports about the model changes nothing here */
export function toRoleForm(current: AiRole | undefined): RoleForm {
  return {
    choice: current ? picked(current) : null,
    spares: current?.fallbacks.map(picked) ?? [],
    overrides: current?.overrides ?? NO_OVERRIDES,
    windowText: current?.overrides.contextTokens?.toString() ?? "",
    thinking: toChoice(current?.thinking ?? null),
    dailyLimit: current?.dailyLimit?.toString() ?? "",
    prices: toPriceForm(current?.prices),
  };
}

/** What the hub takes; empty leaves the number to it */
export const WINDOW_RANGE = { min: 1000, max: 10_000_000 } as const;
export const DAILY_RANGE = { min: 1, max: 1000 } as const;

export function fitsRange(typed: string, { min, max }: { min: number; max: number }): boolean {
  const value = Number(typed);
  return typed.trim() === "" || (Number.isInteger(value) && value >= min && value <= max);
}

const whole = (typed: string): number | null => (typed.trim() === "" ? null : Number(typed));

/** Edited fields without the ones that cannot be saved as they are typed */
export function readable({
  windowText,
  dailyLimit,
  ...edits
}: Partial<RoleForm>): Partial<RoleForm> {
  return {
    ...edits,
    ...(windowText !== undefined && fitsRange(windowText, WINDOW_RANGE) && { windowText }),
    ...(dailyLimit !== undefined && fitsRange(dailyLimit, DAILY_RANGE) && { dailyLimit }),
  };
}

/** Edits made after `sent`, which its answer must not undo */
export function editsSince(edits: Partial<RoleForm>, sent: Partial<RoleForm>): Partial<RoleForm> {
  const left = { ...edits };
  for (const key of FIELDS) if (left[key] === sent[key]) delete left[key];
  return left;
}

export const sameModel = (one: ModelValue | null | undefined, other: ModelValue | null): boolean =>
  one?.model === other?.model && one?.providerId === other?.providerId;

/** Another model keeps nothing said about the one before, and is not a spare of itself */
export function pickModel(
  form: RoleForm,
  current: AiRole | undefined,
  choice: ModelValue | null,
): Partial<RoleForm> {
  const own = toRoleForm(sameModel(current, choice) ? current : undefined);
  return {
    choice,
    spares: form.spares.filter((spare) => !sameModel(spare, choice)),
    overrides: own.overrides,
    windowText: own.windowText,
    prices: own.prices,
  };
}

/** Null while no model is chosen; a model of the administrator is only picked, how it is set up is theirs */
export function toRoleBody(
  role: RoleKey,
  form: RoleForm,
  shared: boolean,
): SetAiRoleData["body"] | null {
  if (form.choice === null) return null;
  if (shared) return picked(form.choice);
  return {
    ...picked(form.choice),
    capabilityOverrides: { ...form.overrides, contextTokens: whole(form.windowText) },
    fallbacks: form.spares.map(picked),
    thinking: fromChoice(form.thinking),
    prices: toPriceBody(form.prices),
    ...(role === "image" && { dailyLimit: whole(form.dailyLimit) }),
  };
}
