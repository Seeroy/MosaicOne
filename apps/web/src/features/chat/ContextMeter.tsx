"use client";

import { getConversationContextOptions } from "@mosaic/api-client";
import { Popover, PopoverContent, PopoverTrigger } from "@mosaic/ui/components/ui/popover";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { Progress } from "@mosaic/ui/components/ui/progress";

const BLOCKS = ["core", "memory", "project", "modules", "tools", "summary", "history"] as const;

export function ContextMeter({ conversationId }: { conversationId: string }) {
  const t = useTranslations("chat.context");
  const format = useFormatter();
  const context = useQuery(getConversationContextOptions({ path: { id: conversationId } }));
  const data = context.data;
  if (!data) return null;
  const share = Math.min(1, data.usedTokens / data.limitTokens);
  const percent = format.number(share, { style: "percent", maximumFractionDigits: 0 });
  const money =
    data.nextCostRub !== null
      ? format.number(data.nextCostRub, {
          style: "currency",
          currency: "RUB",
          maximumFractionDigits: data.nextCostRub >= 1 ? 2 : 4,
        })
      : data.nextCostUsd !== null
        ? `$${data.nextCostUsd.toFixed(5)}`
        : null;

  return (
    <Popover>
      <PopoverTrigger className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-small ml-auto flex min-w-0 cursor-pointer items-center gap-2 font-mono text-xs outline-none focus-visible:ring-2 pointer-coarse:py-1.5">
        <Progress
          meter
          value={Math.max(2, Math.round(share * 100))}
          label={t("title")}
          className="w-24 shrink-0 max-sm:w-14"
          indicatorClassName="bg-chart"
        />
        <span className="truncate tabular-nums">
          {percent}
          {money !== null && ` · ${t("next", { cost: money })}`}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="rounded-control w-64 p-3 font-mono text-xs">
        <p className="mb-2 font-sans text-sm font-medium">{t("title")}</p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
          {BLOCKS.filter((block) => data.blocks[block] > 0).map((block) => (
            <div key={block} className="contents">
              <dt>{t(`block.${block}`)}</dt>
              <dd className="text-right">{format.number(data.blocks[block])}</dd>
            </div>
          ))}
          <dt className="text-muted-foreground">{t("window")}</dt>
          <dd className="text-muted-foreground text-right">
            {format.number(data.limitTokens)}
            {!data.limitKnown && ` ${t("assumed")}`}
          </dd>
        </dl>
        {data.summarized && <p className="text-muted-foreground mt-2">{t("summarized")}</p>}
      </PopoverContent>
    </Popover>
  );
}
