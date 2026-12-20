import { toLocale } from "@mosaic/i18n";
import { type AskPayload, AskPayloadSchema } from "@mosaic/agent/asks";
import { AppError, type Database, InjectPrisma } from "@mosaic/core";
import {
  type AskMessage,
  type AskOutcome,
  type AskPort,
  type AskPress,
  type AskReply,
  type AskReplyContent,
  botTexts,
} from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import { VoiceService } from "../agent/voice.service.ts";
import { requiredInputs } from "../asks/ask-forms.ts";
import type { AskView } from "../asks/asks.schemas.ts";
import { type AskOutcome as Answered, AsksService } from "../asks/asks.service.ts";
import { AskViewsService, intakeRef } from "../asks/ask-views.service.ts";
import type { OwnerSettings } from "../auth/owner-settings.ts";
import { asTelegramOwner } from "./as-owner.ts";

const GONE = { outcome: "gone" } as const;
const GAP = "g:";

const cardLines = (view: AskView): string =>
  view.card
    .filter((item) => item.state !== "saved")
    .map((item, index) => {
      const values = item.fields.flatMap(({ value }) =>
        value === undefined || value === "" ? [] : [String(value)],
      );
      return `${index + 1}. ${item.title}: ${values.join(", ")}`;
    })
    .join("\n");

@Injectable()
export class TelegramAsks implements AskPort {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly asks: AsksService,
    private readonly views: AskViewsService,
    private readonly voice: VoiceService,
  ) {}

  /** null once the question is no longer waiting */
  message(telegramId: bigint, askId: string, actions?: unknown): Promise<AskMessage | null> {
    return asTelegramOwner<AskMessage | null>(this.prisma, telegramId, null, async () => {
      const view = await this.asks.get(askId);
      return view.status === "open" || view.status === "ready" ? this.worded(view, actions) : null;
    });
  }

  press(telegramId: bigint, askId: string, press: AskPress): Promise<AskOutcome> {
    return this.answered<AskOutcome>(telegramId, (owner) => this.pressed(owner, askId, press));
  }

  reply(telegramId: bigint, messageId: number, content: AskReplyContent): Promise<AskReply | null> {
    return asTelegramOwner<AskReply | null>(this.prisma, telegramId, null, async () => {
      const row = await this.prisma.agentAsk.findFirst({
        where: { messageIds: { has: BigInt(messageId) } },
      });
      if (!row) return null;
      const payload = AskPayloadSchema.parse(row.payload);
      return this.answered<AskReply>(telegramId, async () => {
        const text =
          content.kind === "text"
            ? content.text
            : await this.voice.transcribe(await content.load(), "voice:telegram");
        return this.replied(row.id, payload, String(messageId), text.trim());
      });
    });
  }

  sent(
    telegramId: bigint,
    askId: string,
    messageId: number,
    expects: string | null,
  ): Promise<void> {
    return asTelegramOwner(this.prisma, telegramId, undefined, () =>
      this.asks.remember(askId, messageId, expects),
    );
  }

  /** An error of the answer is told to the owner; a question that is gone says only that */
  private answered<T extends AskOutcome | AskReply>(
    telegramId: bigint,
    work: (owner: OwnerSettings) => Promise<T>,
  ): Promise<T | typeof GONE | { outcome: "failed"; code: string }> {
    return asTelegramOwner<T | typeof GONE | { outcome: "failed"; code: string }>(
      this.prisma,
      telegramId,
      GONE,
      async (owner) => {
        try {
          return await work(owner);
        } catch (error: unknown) {
          if (!(error instanceof AppError)) throw error;
          return error.code === "NOT_FOUND" || error.code === "ASK_NOT_WAITING"
            ? GONE
            : { outcome: "failed", code: error.code };
        }
      },
    );
  }

  private async pressed(owner: OwnerSettings, askId: string, press: AskPress): Promise<AskOutcome> {
    const view = await this.asks.get(askId);
    const texts = botTexts(toLocale(owner.language)).ask;
    switch (press.kind) {
      case "yes": {
        if (view.kind === "hint" || view.acceptable)
          return this.done(await this.asks.decide(askId, "yes"));
        const [form] = view.forms;
        if (!form) return GONE;
        if (view.typed) return { outcome: "prompt", question: texts.reply, expects: null };
        return this.plain(askId, form.intake);
      }
      case "no":
        await this.asks.decide(askId, "no");
        return { outcome: "closed", as: "declined" };
      case "never":
        await this.asks.decide(askId, "never");
        return { outcome: "closed", as: "muted" };
      case "reply":
        return { outcome: "prompt", question: texts.reply, expects: null };
      case "value": {
        const choice = view.answer?.choices[press.index];
        return choice ? this.done(await this.asks.value(askId, choice.value)) : GONE;
      }
      case "gap": {
        const form = view.forms[press.index];
        return form ? this.plain(askId, form.intake) : GONE;
      }
      case "confirm": {
        const result = await this.asks.confirm(
          askId,
          view.card.map((item) => ({ key: item.key, values: {} })),
        );
        if (result.ask.status === "ready") {
          const failed = result.ask.card.find((item) => item.state === "failed");
          return { outcome: "failed", code: failed?.error ?? "INTERNAL" };
        }
        const written = result.ask.card.flatMap((item) => (item.draftId ? [item.draftId] : []));
        if (written.length === 1) return this.done(result);
        return { outcome: "done", undoAll: await this.asks.undoable(askId) };
      }
      case "undo":
        await this.asks.undo(askId);
        return { outcome: "closed", as: "undone" };
      case "drop": {
        const waiting = view.card.filter((item) => item.state !== "saved");
        const key = waiting[press.index]?.key;
        if (key === undefined) return GONE;
        const left = await this.asks.drop(askId, key);
        return left.status === "ready"
          ? { outcome: "redraw", message: this.worded(left) }
          : { outcome: "closed", as: "declined" };
      }
      default:
        return press satisfies never;
    }
  }

  /** Without a model a reply can fill one field; anything that needs more has its form in the hub */
  private async plain(askId: string, intake: string): Promise<AskOutcome> {
    const found = await this.textIntake(askId, intake);
    return found
      ? { outcome: "prompt", question: found.question, expects: `${GAP}${intake}` }
      : { outcome: "open" };
  }

  private async textIntake(
    askId: string,
    intake: string,
  ): Promise<{ field: string; question: string } | null> {
    const row = await this.prisma.agentAsk.findFirst({ where: { id: askId } });
    if (!row) return null;
    const payload = AskPayloadSchema.parse(row.payload);
    const reader = await this.views.reader();
    const target = (await this.views.targets(payload, reader.userId)).find(
      (item) => intakeRef(item) === intake,
    );
    const field = target?.intake.textField;
    if (!target || field === undefined) return null;
    const given = payload.kind === "follow_up" ? payload.values : {};
    const lacking = requiredInputs(target.tool.inputSchema).filter(
      (name) => name !== field && !(name in given),
    );
    if (lacking.length > 0) return null;
    const gap =
      payload.kind === "evening"
        ? payload.gaps.find((item) => `${item.slug}.${item.intake}` === intake)?.question
        : undefined;
    return { field, question: gap ?? target.intake.title[reader.language] };
  }

  private async replied(
    askId: string,
    payload: AskPayload,
    messageId: string,
    text: string,
  ): Promise<AskReply> {
    const expects = payload.kind === "hint" ? undefined : payload.prompts[messageId];
    if (expects?.startsWith(GAP)) {
      const intake = expects.slice(GAP.length);
      const found = await this.textIntake(askId, intake);
      if (!found) return { outcome: "failed", code: "ASK_INTAKE_UNAVAILABLE" };
      return this.done(await this.asks.record(askId, intake, { [found.field]: text }));
    }
    switch (payload.kind) {
      case "missing":
        return this.done(await this.asks.value(askId, text));
      case "evening":
      case "follow_up":
        await this.asks.answer(askId, text, "telegram");
        return { outcome: "sorting" };
      case "hint":
        return GONE;
      default:
        return payload satisfies never;
    }
  }

  private undoOf({ draft }: Answered): { undoId?: string } {
    return draft?.undoUntil ? { undoId: draft.id } : {};
  }

  private done(result: Answered): { outcome: "done"; undoId?: string } {
    return { outcome: "done", ...this.undoOf(result) };
  }

  private worded(view: AskView, actions?: unknown): AskMessage {
    const ready = view.status === "ready";
    return {
      id: view.id,
      kind: view.kind,
      title: view.title,
      body: ready ? cardLines(view) : view.body,
      ready,
      items: view.card.filter((item) => item.state !== "saved").length,
      choices: view.answer?.choices.map((choice) => choice.label) ?? [],
      gaps: view.forms.flatMap((form) => (form.question === null ? [] : [form.question])),
      typed: view.typed,
      link: view.link,
      actions,
    };
  }
}
