import { toLocale } from "@mosaic/i18n";
import { type Database, InjectPrisma, InjectRedis, isProblem } from "@mosaic/core";
import { draftRevision } from "@mosaic/module-runtime";
import { UiNodeSchema } from "@mosaic/renderer";
import {
  type DraftArm,
  type DraftCard,
  type DraftDecision,
  type DraftGroupDecision,
  draftGroupRevision,
  type DraftPort,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { DraftErrors } from "../drafts/drafts.errors.ts";
import type { ModuleDraftView } from "../drafts/drafts.schemas.ts";
import { ModuleDraftsService } from "../drafts/drafts.service.ts";
import { armDeletion, takeArm } from "./arming.ts";
import { asTelegramOwner } from "./as-owner.ts";
import { failedOutcome } from "./failed-outcome.ts";

function cardOf(view: ModuleDraftView, locale: string): DraftCard {
  const node = view.card === null ? null : UiNodeSchema.safeParse(view.card);
  return {
    id: view.id,
    revision: draftRevision(view.payload),
    title: view.title,
    moduleName: view.module.name[toLocale(locale)],
    kind: view.kind,
    destructive: view.destructive,
    available: view.available,
    editable: view.fields.length > 0,
    node: node?.success ? node.data : null,
    rows: view.rows,
    duplicate: view.duplicate,
    note: view.note,
  };
}

/** same service as the web card; a deletion takes two presses (ADR-0027, ADR-0064) */
@Injectable()
export class TelegramDraftsService implements DraftPort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly drafts: ModuleDraftsService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  /** null when nothing is left to decide */
  card(telegramId: bigint, draftId: string): Promise<DraftCard | null> {
    return asTelegramOwner<DraftCard | null>(this.prisma, telegramId, null, async (owner) => {
      const view = await this.drafts.waitingView(draftId);
      return view && cardOf(view, owner.language);
    });
  }

  /** what the module proposed and the bot has not shown yet */
  unshown(telegramId: bigint, moduleSlug: string): Promise<DraftCard[]> {
    return asTelegramOwner<DraftCard[]>(this.prisma, telegramId, [], async (owner) =>
      (await this.drafts.unshown(moduleSlug)).map((view) => cardOf(view, owner.language)),
    );
  }

  group(telegramId: bigint, messageId: number): Promise<DraftCard[]> {
    return asTelegramOwner<DraftCard[]>(this.prisma, telegramId, [], async (owner) =>
      (await this.drafts.shownIn(messageId)).map((view) => cardOf(view, owner.language)),
    );
  }

  saveGroup(telegramId: bigint, messageId: number, revision: string): Promise<DraftGroupDecision> {
    const gone: DraftGroupDecision = { outcome: "gone" };
    return asTelegramOwner<DraftGroupDecision>(this.prisma, telegramId, gone, async (owner) => {
      const views = await this.drafts.shownIn(messageId);
      if (views.length === 0) return gone;
      const cards = views.map((view) => cardOf(view, owner.language));
      if (draftGroupRevision(cards) !== revision) return { outcome: "changed", cards };
      let saved = 0;
      const failed: Array<Extract<DraftGroupDecision, { outcome: "decided" }>["failed"][number]> =
        [];
      // one after another: a module may check a record against the one before it
      for (const card of cards) {
        try {
          await this.drafts.decide(card.id, true);
          saved += 1;
        } catch (error: unknown) {
          if (!isProblem(error)) throw error;
          // decided elsewhere meanwhile: nothing to try again
          if (error.code === DraftErrors.DRAFT_NOT_PENDING) continue;
          const { code, words } = failedOutcome(error);
          failed.push({ card, code, words });
        }
      }
      return { outcome: "decided", saved, failed };
    });
  }

  sent(telegramId: bigint, draftIds: readonly string[], messageId: number): Promise<void> {
    return asTelegramOwner(this.prisma, telegramId, undefined, async () => {
      await this.prisma.moduleDraft.updateMany({
        where: { id: { in: [...draftIds] } },
        data: { telegramMessageIds: { push: BigInt(messageId) } },
      });
    });
  }

  arm(telegramId: bigint, draftId: string, revision: string): Promise<DraftArm> {
    const gone: DraftArm = { outcome: "gone" };
    return asTelegramOwner<DraftArm>(this.prisma, telegramId, gone, async (owner) => {
      const view = await this.drafts.waitingView(draftId);
      if (!view) return gone;
      const card = cardOf(view, owner.language);
      if (!view.destructive || card.revision !== revision) return { outcome: "changed", card };
      await armDeletion(this.redis, owner.id, draftId, revision);
      return { outcome: "armed", card };
    });
  }

  decide(
    telegramId: bigint,
    draftId: string,
    revision: string,
    approve: boolean,
    options?: { second: boolean },
  ): Promise<DraftDecision> {
    const gone: DraftDecision = { outcome: "gone" };
    return asTelegramOwner<DraftDecision>(this.prisma, telegramId, gone, async (owner) => {
      const view = await this.drafts.waitingView(draftId);
      if (!view) return gone;
      if (approve) {
        const card = cardOf(view, owner.language);
        if (card.revision !== revision) return { outcome: "changed", card };
        // enforced here, not only by the buttons: a forged callback must not delete anything
        if (view.destructive) {
          const armed = options?.second ? await takeArm(this.redis, owner.id, draftId) : null;
          if (armed !== revision) return { outcome: "unarmed", card };
        }
      }
      try {
        await this.drafts.decide(draftId, approve);
      } catch (error: unknown) {
        if (!isProblem(error)) throw error;
        if (error.code === DraftErrors.DRAFT_NOT_PENDING) return gone;
        return failedOutcome(error);
      }
      return { outcome: approve ? "saved" : "declined" };
    });
  }
}
