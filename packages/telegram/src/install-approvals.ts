import { type Locale, permissionWording } from "@mosaic/i18n";
import en from "@mosaic/i18n/messages/en.json";
import ru from "@mosaic/i18n/messages/ru.json";
import { type Api, type Composer, type Context, InlineKeyboard } from "grammy";
import { type ResolvedLinks, screenButton } from "./links.ts";
import { type Mark, marked } from "./marks.ts";
import type {
  InstallApprovalPort,
  InstallOutcome,
  InstallPermission,
  InstallQuestion,
} from "./ports/access.ts";
import { botTexts, escapeHtml, format } from "./texts.ts";

const INSTALL_CALLBACK = /^mi:([yn]):([0-9a-f-]{36})$/;

/** Telegram counts 4096 characters of the text; tags do not count, the room is kept for them anyway */
const MESSAGE_LIMIT = 3900;
/** how many items of one right are kept when the whole list does not fit */
const TRIMMED_SCOPE = 3;

const PERMISSION_TEXTS = { ru: ru.modules.permissions, en: en.modules.permissions } as const;

const OUTCOME_MARKS = {
  approved: "done",
  declined: "declined",
  expired: "info",
  failed: "failed",
  withdrawn: "info",
  superseded: "info",
} as const satisfies Record<InstallOutcome, Mark>;

const callbackOf = (approve: boolean, requestId: string): string =>
  `mi:${approve ? "y" : "n"}:${requestId}`;

function permissionLine(
  locale: Locale,
  permission: InstallPermission,
  scopeLimit: number | null,
): string {
  const texts = botTexts(locale).install;
  const wording = permissionWording(PERMISSION_TEXTS[locale], locale, permission);
  const title = wording?.title ?? permission.id;
  const scope = wording?.scope ?? permission.items;
  const shown = scopeLimit === null ? scope : scope.slice(0, scopeLimit);
  const marks = [
    ...(permission.added ? [texts.added] : []),
    ...(permission.elevated ? [texts.elevated] : []),
  ];
  const head = `• <b>${escapeHtml(title)}</b>${marks.length > 0 ? ` (${escapeHtml(marks.join(", "))})` : ""}`;
  const detail = wording?.detail ? ` — ${escapeHtml(wording.detail)}` : "";
  const items =
    shown.length > 0
      ? `: ${shown.map((item) => `<code>${escapeHtml(item)}</code>`).join(", ")}${shown.length < scope.length ? ` +${scope.length - shown.length}` : ""}`
      : "";
  return `${head}${detail}${items}`;
}

/** The question as HTML; with `scopeLimit` long lists of hosts and names are cut to fit one message */
function installQuestionText(
  locale: Locale,
  question: InstallQuestion,
  scopeLimit: number | null = null,
): string {
  const texts = botTexts(locale).install;
  const name = question.name[locale];
  const title =
    question.installedVersion === null
      ? format(texts.title, { name, version: question.version })
      : format(texts.titleUpdate, {
          name,
          from: question.installedVersion,
          to: question.version,
        });
  const signature =
    question.signature === "signed"
      ? format(texts.signature.signed, { key: question.publisherKey?.slice(0, 16) ?? "" })
      : texts.signature[question.signature];
  const added = question.permissions.filter((permission) => permission.added).length;
  const rights =
    question.installedVersion !== null && added > 0
      ? format(texts.rightsWithNew, { count: question.permissions.length, added })
      : format(texts.rights, { count: question.permissions.length });
  const removed = question.removed.map(
    (permission) =>
      permissionWording(PERMISSION_TEXTS[locale], locale, permission)?.title ?? permission.id,
  );
  const sections = [
    `<b>${escapeHtml(marked("danger", title))}</b>`,
    [
      escapeHtml(texts.source[question.source]),
      `<code>${escapeHtml(question.moduleId)}</code>`,
      escapeHtml(format(texts.author, { author: question.author })),
      escapeHtml(signature),
      escapeHtml(texts.runs[question.trust]),
    ].join("\n"),
    ...(question.signatureConcern === null
      ? []
      : [`<b>${escapeHtml(texts.concern[question.signatureConcern])}</b>`]),
    question.permissions.length === 0
      ? escapeHtml(texts.none)
      : [
          `<b>${escapeHtml(rights)}</b>`,
          ...question.permissions.map((permission) =>
            permissionLine(
              locale,
              { ...permission, added: question.installedVersion !== null && permission.added },
              scopeLimit,
            ),
          ),
        ].join("\n"),
    ...(removed.length > 0
      ? [escapeHtml(format(texts.removed, { rights: removed.join(", ") }))]
      : []),
    ...(question.ownScreens ? [escapeHtml(texts.ownScreens)] : []),
    ...(scopeLimit === null ? [] : [escapeHtml(texts.trimmed)]),
    escapeHtml(question.webOnly ? texts.webOnly : texts.lifetime),
  ];
  return sections.join("\n\n");
}

const visibleLength = (html: string): number => html.replace(/<[^>]+>/g, "").length;

/** Fits the full list when it can, cuts the lists of items when it cannot, never the rights themselves */
function fittedText(locale: Locale, question: InstallQuestion): string {
  for (const limit of [null, TRIMMED_SCOPE, 0]) {
    const text = installQuestionText(locale, question, limit);
    if (visibleLength(text) <= MESSAGE_LIMIT) return text;
  }
  return installQuestionText(locale, question, 0);
}

/** Asks the administrator about a package started where they are not looking; the id of the message */
export async function sendInstallQuestion(
  api: Api,
  telegramId: bigint,
  locale: Locale,
  question: InstallQuestion,
  links: ResolvedLinks,
): Promise<number> {
  const texts = botTexts(locale).install;
  const keyboard = new InlineKeyboard();
  if (question.webOnly) {
    // a Telegram account alone must not stand in for the second factor
    screenButton(keyboard, texts.openWeb, "/settings/modules", links);
  } else {
    keyboard.text(texts.confirm, callbackOf(true, question.requestId));
  }
  keyboard.text(texts.decline, callbackOf(false, question.requestId));
  const sent = await api.sendMessage(Number(telegramId), fittedText(locale, question), {
    parse_mode: "HTML",
    reply_markup: keyboard,
  });
  return sent.message_id;
}

const outcomeText = (
  locale: Locale,
  outcome: InstallOutcome,
  name: Record<Locale, string>,
  version: string,
): string =>
  marked(
    OUTCOME_MARKS[outcome],
    format(botTexts(locale).install.outcome[outcome], { name: name[locale], version }),
  );

/** The question answered elsewhere: its buttons go, so it cannot be answered twice */
export async function closeInstallQuestion(
  api: Api,
  telegramId: bigint,
  messageId: number,
  locale: Locale,
  closed: { outcome: InstallOutcome; name: Record<Locale, string>; version: string },
): Promise<void> {
  await api.editMessageText(
    Number(telegramId),
    messageId,
    outcomeText(locale, closed.outcome, closed.name, closed.version),
  );
}

export function registerInstallApprovals(
  composer: Composer<Context>,
  port: InstallApprovalPort,
  locale: Locale,
): void {
  const texts = botTexts(locale).install;
  composer.callbackQuery(INSTALL_CALLBACK, async (ctx) => {
    const [, decision, requestId] = ctx.match;
    const message = ctx.callbackQuery.message;
    // installing may take longer than Telegram waits for the button to stop spinning
    await ctx.answerCallbackQuery();
    if (!requestId || !message) return;
    // the question lives only in the administrator's own chat with the bot, never in a copy elsewhere
    if (message.chat.type !== "private" || message.chat.id !== ctx.from.id) return;
    if ("forward_origin" in message && message.forward_origin !== undefined) return;
    const result = await port.decide(
      BigInt(ctx.from.id),
      message.message_id,
      requestId,
      decision === "y",
    );
    switch (result.kind) {
      case "ignored":
        return;
      case "stepUp":
        await ctx.reply(texts.stepUp);
        return;
      case "approved":
      case "declined":
      case "expired":
      case "failed":
      case "withdrawn":
      case "superseded":
        await ctx.editMessageText(outcomeText(locale, result.kind, result.name, result.version));
        return;
      default:
        return result satisfies never;
    }
  });
}
