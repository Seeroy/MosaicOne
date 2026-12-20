import type { UiNode } from "@mosaic/renderer";
import type { ModuleErrorWords } from "../errors.ts";

/** A draft of a module as the bot shows it (ADR-0027) */
export interface DraftCard {
  id: string;
  /** changes with the content, so a yes counts only for what was shown */
  revision: string;
  title: string;
  moduleName: string;
  kind: "entity" | "tool";
  destructive: boolean;
  /** false while the module is not running: only declining works */
  available: boolean;
  /** it has fields the owner can change on a screen */
  editable: boolean;
  /** the module's own card; without one the rows are shown */
  node: UiNode | null;
  rows: ReadonlyArray<{ label: string; value: string }>;
  duplicate: boolean;
  note: string | null;
}

export type DraftDecision =
  | { outcome: "saved" | "declined" }
  /** the content is not what the buttons were under; nothing was decided */
  | { outcome: "changed"; card: DraftCard }
  /** a deletion that was not confirmed twice; nothing was decided */
  | { outcome: "unarmed"; card: DraftCard }
  | { outcome: "gone" }
  /** a code of the error catalog, or of the module with its words; the draft still waits */
  | { outcome: "failed"; code: string; words?: ModuleErrorWords | undefined };

/** What came of "Save all" under several drafts */
export type DraftGroupDecision =
  | {
      outcome: "decided";
      saved: number;
      /** still waiting, each with a code of the error catalog or of the module with its words */
      failed: ReadonlyArray<{
        card: DraftCard;
        code: string;
        words?: ModuleErrorWords | undefined;
      }>;
    }
  /** the drafts are not those the buttons were under; nothing was decided */
  | { outcome: "changed"; cards: DraftCard[] }
  | { outcome: "gone" };

/** What came of the first press on a deletion; `changed`: the content is not what the button was under */
export type DraftArm = { outcome: "armed" | "changed"; card: DraftCard } | { outcome: "gone" };

export interface DraftPort {
  /** `telegramId` comes from the verified Telegram update, the draft id is only a pointer checked against them */
  decide(
    telegramId: bigint,
    draftId: string,
    revision: string,
    approve: boolean,
    options?: { second: boolean },
  ): Promise<DraftDecision>;
  arm(telegramId: bigint, draftId: string, revision: string): Promise<DraftArm>;
  /** the card of a draft that still waits */
  card(telegramId: bigint, draftId: string): Promise<DraftCard | null>;
  /** the message of the private chat that shows the drafts, so that a reply or a button finds them */
  sent(telegramId: bigint, draftIds: readonly string[], messageId: number): Promise<void>;
  /** the drafts a message shows that still wait */
  group(telegramId: bigint, messageId: number): Promise<DraftCard[]>;
  saveGroup(telegramId: bigint, messageId: number, revision: string): Promise<DraftGroupDecision>;
}
