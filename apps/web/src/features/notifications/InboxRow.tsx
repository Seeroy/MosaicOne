"use client";

import { X } from "@phosphor-icons/react";
import type { Notification } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { useFormatter, useNow, useTranslations } from "next-intl";
import type { NotificationButton } from "./useNotificationButtons.ts";
import type { SourceLook } from "./useSourceLook.ts";

export function InboxRow({
  item,
  look,
  onOpen,
  onRemove,
  onPress,
  busy,
}: {
  item: Notification;
  look: SourceLook;
  onOpen: () => void;
  onRemove: () => void;
  onPress: (button: NotificationButton) => void;
  busy: boolean;
}) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  return (
    <li
      className={cn(
        "group/row hover:bg-surface-warm relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-3 py-2.5 transition-colors",
        !item.read && "bg-accent-soft/40",
      )}
    >
      <ModuleTile color={look.color} className="mt-0.5 size-8">
        <look.icon weight="duotone" className="size-4" />
      </ModuleTile>
      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpen}
          className="block w-full cursor-pointer text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          <span
            className={cn(
              "block truncate text-[13px] font-medium",
              item.read && "text-muted-foreground",
            )}
          >
            {item.title}
          </span>
          {!item.read && <span className="sr-only">{t("unread")}</span>}
          {item.body !== "" && (
            <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-[12.5px] whitespace-pre-line">
              {item.body}
            </span>
          )}
          <time
            dateTime={new Date(item.createdAt).toISOString()}
            className="text-meta mt-1 block font-mono text-[11px]"
          >
            {look.label !== null && `${look.label} · `}
            {format.relativeTime(new Date(item.createdAt), now)}
          </time>
        </button>
        {item.actions !== undefined && (
          // above the overlay that makes the whole row clickable
          <div className="relative z-10 mt-1.5 flex flex-wrap gap-1.5">
            {item.actions.map((button) => (
              <Button
                key={button.index}
                variant="secondary"
                size="sm"
                disabled={busy && button.navigate === undefined}
                onClick={() => onPress(button)}
              >
                {button.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("remove")}
        title={t("remove")}
        onClick={onRemove}
        className="relative z-10 transition-opacity focus-visible:opacity-100 pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100"
      >
        <X />
      </Button>
    </li>
  );
}
