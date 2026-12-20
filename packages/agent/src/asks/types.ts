import type { ToolKind } from "@mosaic/sdk";
import type {
  AskDeclarations,
  Expectation,
  ExpectationRequest,
  Intake,
  Localized,
} from "@mosaic/sdk";
import { z } from "zod";

export const ASK_KINDS = ["follow_up", "missing", "evening", "hint"] as const;
export type AskKind = (typeof ASK_KINDS)[number];

export const ASK_STATUSES = [
  "open",
  "working",
  "ready",
  "done",
  "declined",
  "muted",
  "expired",
] as const;
export type AskStatus = (typeof ASK_STATUSES)[number];

/** the statuses of a question that still waits for the owner */
export const WAITING: readonly AskStatus[] = ["open", "working", "ready"];

/** `ref.type` of a notification that carries a question; its id is the id of the question */
export const ASK_REF = "ask";

export const ASK_USAGE_SOURCE = "automation:asks";

/** the key of the daily job of the evening talk in `scheduled_fire` */
export const EVENING_JOB = "ask.evening";
export const EVENING_KEY = "evening";

export interface IntakeInfo {
  slug: string;
  moduleId: string;
  name: Localized;
  intake: Intake;
  tool: { name: string; kind: ToolKind; reversible: boolean; inputSchema: Record<string, unknown> };
}

/** What the questions need of the module runtime; ModuleManager satisfies it as is */
export interface AskModules {
  contributions(): ReadonlyArray<{ slug: string; asks: AskDeclarations }>;
  contribution(slug: string): { slug: string; name: Localized; asks: AskDeclarations } | undefined;
  intakeTarget(source: string, reference: string): IntakeInfo | null;
  expectations(request: ExpectationRequest): Promise<Array<Expectation & { slug: string }>>;
}

const Values = z.record(z.string(), z.json());

const CardItemSchema = z.object({
  /** stable within the card, what an edit names */
  key: z.string(),
  slug: z.string(),
  intake: z.string(),
  values: Values,
  state: z.enum(["waiting", "saved", "failed"]),
  /** the record "Undo" takes back, kept once written */
  draftId: z.uuid().nullable(),
  error: z.string().nullable(),
});
export type CardItem = z.output<typeof CardItemSchema>;

const Card = z.array(CardItemSchema);

/** messages of the bot that ask for one thing, and what a reply to each is read as */
const Prompts = z.record(z.string(), z.string());

const FollowUpPayload = z.object({
  kind: z.literal("follow_up"),
  /** the module whose record it follows, and the intake it offers as its manifest names it */
  source: z.string(),
  offer: z.string(),
  values: Values,
  card: Card,
  prompts: Prompts,
});

const MissingPayload = z.object({
  kind: z.literal("missing"),
  tool: z.string(),
  input: Values,
  field: z.string(),
  answerType: z.enum(["text", "number", "date"]),
  choices: z.array(z.object({ label: z.string(), value: z.string() })),
  prompts: Prompts,
});

const GapSchema = z.object({ slug: z.string(), intake: z.string(), question: z.string() });
export type Gap = z.output<typeof GapSchema>;

const EveningPayload = z.object({
  kind: z.literal("evening"),
  gaps: z.array(GapSchema),
  /** what the day has already */
  filled: z.array(z.string()),
  card: Card,
  prompts: Prompts,
});

const HintPayload = z.object({ kind: z.literal("hint"), path: z.string() });

export const AskPayloadSchema = z.discriminatedUnion("kind", [
  FollowUpPayload,
  MissingPayload,
  EveningPayload,
  HintPayload,
]);
export type AskPayload = z.output<typeof AskPayloadSchema>;

export interface AskSettings {
  enabled: boolean;
  followUps: boolean;
  missing: boolean;
  hints: boolean;
  evening: boolean;
  /** `HH:mm` in the owner's time zone */
  eveningTime: string;
  /** questions after records and hints a day */
  dailyLimit: number;
  mutedModules: string[];
  mutedKeys: string[];
}

/** Quiet by default: nothing is sent at a set time until the owner asks for it (ADR-0052) */
export const DEFAULT_ASK_SETTINGS: AskSettings = {
  enabled: true,
  followUps: true,
  missing: true,
  hints: true,
  evening: false,
  eveningTime: "21:00",
  dailyLimit: 3,
  mutedModules: [],
  mutedKeys: [],
};
