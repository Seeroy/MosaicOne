import { FolderSimple, Sparkle, WarningCircle } from "@phosphor-icons/react";
import type { ConversationListItem } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { ageOf } from "./chat-groups.ts";
import { ChatRetry } from "./ChatRetry";
import { MODE_ICON } from "./chat-modes.ts";
import { HoverItem } from "@mosaic/ui/components/hover-list";

export function ChatRow({
  item,
  href,
  active,
  onNavigate,
}: {
  item: ConversationListItem;
  href: "/chat" | "/tma" | `/c/${string}`;
  active: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  const t = useTranslations("chats");
  const format = useFormatter();
  const main = item.kind === "main";
  const Icon = main ? Sparkle : item.project ? FolderSimple : MODE_ICON[item.mode];
  const age = ageOf(item.updatedAt, new Date());
  const time =
    age === "today"
      ? format.dateTime(item.updatedAt, { hour: "2-digit", minute: "2-digit" })
      : age === "yesterday"
        ? t("yesterdayShort")
        : format.dateTime(item.updatedAt, { day: "numeric", month: "short" });
  return (
    <HoverItem id={item.id}>
      <div>
        <Link
          href={href}
          {...(onNavigate && { onClick: onNavigate })}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex items-start gap-2.5 rounded-control px-2.5 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            active && "bg-accent-soft",
          )}
        >
          <Icon
            weight="duotone"
            className={cn("mt-0.5 size-[17px] shrink-0", main ? "text-accent-text" : "text-meta")}
            aria-hidden="true"
          />
          {item.project && <span className="sr-only">{item.project.title}</span>}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-[13px] leading-snug",
                  item.unread && "font-semibold",
                )}
              >
                {main ? t("main") : (item.title ?? t("untitled"))}
              </span>
              {item.unread && (
                <span className="bg-primary size-2 shrink-0 self-center rounded-full">
                  <span className="sr-only">{t("unread")}</span>
                </span>
              )}
              {!main && <span className="text-meta shrink-0 font-mono text-[11px]">{time}</span>}
            </span>
            {item.failed ? (
              <span className="text-danger flex items-center gap-1 pr-24 text-xs leading-snug">
                <WarningCircle weight="duotone" className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{t("failed")}</span>
              </span>
            ) : (
              <span className="text-muted-foreground block truncate text-xs leading-snug">
                {item.preview ?? t("noMessages")}
              </span>
            )}
          </span>
        </Link>
        {item.failed && <ChatRetry id={item.id} href={href} onNavigate={onNavigate} />}
      </div>
    </HoverItem>
  );
}
