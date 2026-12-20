import type { Locale } from "@mosaic/i18n";
import { type Api, type Composer, type Context, InlineKeyboard } from "grammy";
import { type Mark, marked } from "./marks.ts";
import type { ApprovalOutcome, ApprovalPort, TrustRequest } from "./ports/access.ts";
import { botTexts, escapeHtml, format } from "./texts.ts";

const APPROVAL_CALLBACK = /^ap:([yn]):([0-9a-f-]{36})$/;

const OUTCOME_MARKS = {
  approved: "done",
  declined: "declined",
  expired: "info",
  failed: "failed",
} as const satisfies Record<ApprovalOutcome, Mark>;

/** Asks the owner to confirm what was started on the web with a code: the second half of a dangerous action */
export async function sendTrustRequest(
  api: Api,
  telegramId: bigint,
  locale: Locale,
  request: TrustRequest,
): Promise<void> {
  const texts = botTexts(locale);
  const lines = [
    `<b>${escapeHtml(marked("danger", format(texts.trust.title, { name: request.name[locale] })))}</b>`,
    escapeHtml(format(texts.trust.body, { version: request.version, author: request.author })),
    ...(request.unsigned ? [escapeHtml(texts.trust.unsigned)] : []),
    ...(request.risky.length > 0
      ? [escapeHtml(format(texts.trust.risky, { list: request.risky.join("; ") }))]
      : []),
  ];
  await api.sendMessage(Number(telegramId), lines.join("\n\n"), {
    parse_mode: "HTML",
    reply_markup: new InlineKeyboard()
      .text(texts.trust.confirm, `ap:y:${request.requestId}`)
      .text(texts.trust.decline, `ap:n:${request.requestId}`),
  });
}

export function registerApprovals(
  composer: Composer<Context>,
  port: ApprovalPort,
  locale: Locale,
): void {
  const texts = botTexts(locale);
  composer.callbackQuery(APPROVAL_CALLBACK, async (ctx) => {
    const [, decision, requestId] = ctx.match;
    if (!requestId) return;
    // the button stops spinning first: switching a module over may take longer than Telegram waits
    await ctx.answerCallbackQuery();
    const outcome = await port.decide(BigInt(ctx.from.id), requestId, decision === "y");
    // the new text drops the keyboard, so a request cannot be answered twice
    await ctx.editMessageText(marked(OUTCOME_MARKS[outcome], texts.trust[outcome]));
  });
}
