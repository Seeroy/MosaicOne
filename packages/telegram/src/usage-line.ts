import { DEFAULT_LOCALE, type Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { marked } from "./marks.ts";
import type { RunSpend, UsagePort } from "./ports/usage.ts";
import { botTexts, format } from "./texts.ts";
import { isNotModified } from "./transport.ts";

const CALLBACK = /^us:(on|off)$/;

const SIGNS: Readonly<Record<string, string>> = { RUB: "₽", USD: "$" };

// below this the digits shown would read as free
const SMALLEST_ROUBLES = 0.0001;

// a model name comes from a provider and must not restyle the line
const bare = (model: string): string => model.replace(/[*`[\]\r\n|]/g, "");

function roubles(value: number, locale: Locale): string {
  const amount = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: value >= 1 ? 2 : 4,
  });
  return value > 0 && value < SMALLEST_ROUBLES
    ? `< ${amount.format(SMALLEST_ROUBLES)}`
    : amount.format(value);
}

const dollars = (value: number): string =>
  `$${value >= 0.01 ? value.toFixed(3) : value.toFixed(5)}`;

/** roubles first as everywhere in the hub, dollars when no rate is known */
function money(spend: RunSpend, locale: Locale): string | null {
  if (spend.costRub !== null) return roubles(spend.costRub, locale);
  return spend.costUsd === null ? null : dollars(spend.costUsd);
}

function cost(spend: RunSpend, locale: Locale): string {
  const texts = botTexts(locale).usage;
  const amounts = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
  // roubles a provider took are already the cost in roubles
  const own = Object.entries(spend.billed)
    .filter(([unit]) => unit !== "RUB")
    .map(
      ([unit, amount]) =>
        `${amounts.format(amount)} ${unit === "credits" ? texts.credits : (SIGNS[unit] ?? bare(unit))}`,
    );
  const known = money(spend, locale);
  if (own.length > 0) {
    const worth = known !== null && (spend.costRub ?? spend.costUsd ?? 0) > 0 ? ` (${known})` : "";
    const partly = spend.billedMissing ? `, ${texts.partlyBilled}` : "";
    return `${own.join(" + ")}${worth}${partly}`;
  }
  if (spend.billedMissing && (spend.billed["RUB"] === undefined || known === null))
    return texts.noBilled;
  return known ?? texts.noCost;
}

/** `model · 12 345 in (3 000 cached) · 678 out · 0.42 RUB`, without any markup */
export function usageLine(spend: RunSpend, locale: Locale = DEFAULT_LOCALE): string {
  const texts = botTexts(locale).usage;
  const count = new Intl.NumberFormat(locale);
  const [answered, ...others] = spend.models.map(bare);
  const first =
    answered !== undefined && spend.fallbackFrom !== null
      ? format(texts.fallback, { model: answered, from: bare(spend.fallbackFrom) })
      : answered;
  const models = first === undefined ? null : [first, ...others].join(" + ");
  // no call was recorded with tokens or a price: the provider said nothing about the answer
  const silent =
    spend.inputTokens === 0 &&
    spend.outputTokens === 0 &&
    spend.costRub === null &&
    spend.costUsd === null &&
    Object.keys(spend.billed).length === 0;
  const part = (text: string, tokens: number): string =>
    tokens > 0 ? format(text, { count: count.format(tokens) }) : "";
  const figures = silent
    ? [texts.noUsage]
    : [
        `${format(texts.input, { count: count.format(spend.inputTokens) })}${part(texts.cached, spend.cachedTokens)}`,
        `${format(texts.output, { count: count.format(spend.outputTokens) })}${part(texts.reasoning, spend.reasoningTokens)}`,
        cost(spend, locale),
        ...(spend.tariff === null ? [] : [texts.tariffs[spend.tariff]]),
      ];
  return marked("spent", [...(models === null ? [] : [models]), ...figures].join(" · "));
}

const FENCE = /^```/gm;

/** The line in its own paragraph under the answer; a code block left open is closed before it */
export function withUsageLine(markdown: string, spend: RunSpend, locale?: Locale): string {
  const open = (markdown.match(FENCE)?.length ?? 0) % 2 === 1;
  // asterisks, because underscores are common in model names
  return `${markdown}${open ? "\n```" : ""}\n\n*${usageLine(spend, locale)}*`;
}

/** `/usage` shows the state, its button switches the line */
export function registerUsageLine(bot: Composer<Context>, chat: UsagePort, locale?: Locale): void {
  const texts = botTexts(locale).usage;
  const menu = (shown: boolean): { text: string; keyboard: InlineKeyboard } => ({
    text: format(texts.current, { state: shown ? texts.stateOn : texts.stateOff }),
    keyboard: new InlineKeyboard().text(
      shown ? texts.buttonOn : texts.buttonOff,
      `us:${shown ? "off" : "on"}`,
    ),
  });

  bot.command("usage", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    const { text, keyboard } = menu(await chat.usageShown(BigInt(ctx.from?.id ?? 0)));
    await ctx.reply(text, { reply_markup: keyboard });
  });

  bot.callbackQuery(CALLBACK, async (ctx) => {
    // the button names the wanted state, so two taps do not switch it back
    const on = ctx.match[1] === "on";
    await chat.setUsageShown(BigInt(ctx.from.id), on);
    await ctx.answerCallbackQuery({ text: on ? texts.shown : texts.hidden });
    const { text, keyboard } = menu(on);
    try {
      await ctx.editMessageText(text, { reply_markup: keyboard });
    } catch (error: unknown) {
      if (!isNotModified(error)) throw error;
    }
  });
}
