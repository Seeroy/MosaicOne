"use client";

import {
  BellSlash,
  Checks,
  GearSix,
  SpeakerHigh,
  SpeakerSlash,
  BellRinging,
  Tray,
} from "@phosphor-icons/react";
import type { Notification } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button, buttonVariants } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AskList } from "@/features/asks/AskList";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { appPathOf } from "@/shared/telegram/paths.ts";
import { InboxRow } from "./InboxRow";
import { useSound } from "./sound.ts";
import { useNotificationButtons } from "./useNotificationButtons.ts";
import { useNotifications } from "./useNotifications.ts";
import { useSourceLook } from "./useSourceLook.ts";
import { Toggle } from "@mosaic/ui/components/ui/toggle";

type Filter = "all" | "unread";

export function InboxPanel({
  onNavigate,
  className,
}: {
  onNavigate?: (() => void) | undefined;
  className?: string;
}) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const look = useSourceLook();
  const buttons = useNotificationButtons(onNavigate);
  const [filter, setFilter] = useState<Filter>("all");
  const [sound, setSound] = useSound();
  const { notifications, unread, loading, error, retry, markRead, markAllRead, remove } =
    useNotifications();
  const shown = filter === "all" ? notifications : notifications.filter((item) => !item.read);

  const open = (item: Notification): void => {
    if (!item.read) markRead.mutate({ path: { id: item.id } });
    const link = appPathOf(item.link);
    if (link === null) return;
    router.push(link);
    onNavigate?.();
  };

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <header className="border-border flex items-center gap-1 border-b p-2">
        <Segmented<Filter>
          label={t("title")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", icon: Tray, label: t("all") },
            {
              value: "unread",
              icon: BellRinging,
              label: unread > 0 ? `${t("unreadTab")} ${unread}` : t("unreadTab"),
            },
          ]}
        />
        <span className="flex-1" />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("readAll")}
          title={t("readAll")}
          disabled={unread === 0 || markAllRead.isPending}
          onClick={() => markAllRead.mutate({})}
        >
          <Checks weight="bold" />
        </Button>
        <Toggle
          pressed={sound}
          aria-label={t("sound")}
          title={t("sound")}
          onPressedChange={setSound}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        >
          {sound ? <SpeakerHigh weight="duotone" /> : <SpeakerSlash weight="duotone" />}
        </Toggle>
        <Link
          href="/settings/notifications"
          aria-label={t("settings")}
          title={t("settings")}
          {...(onNavigate && { onClick: onNavigate })}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        >
          <GearSix weight="duotone" />
        </Link>
      </header>
      {error !== null && (
        <div className="p-3">
          <ProblemNotice problem={toProblem(error)} onAction={retry} actionLabel={t("retry")} />
        </div>
      )}
      <AskList className="border-border max-h-[60%] shrink-0 overflow-y-auto border-b p-2 empty:hidden" />
      {!loading && error === null && shown.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-1.5 px-6 py-10 text-center text-[13px]">
          <span className="bg-surface-warm mb-1 grid size-11 place-items-center rounded-full">
            <BellSlash weight="duotone" className="size-5" aria-hidden="true" />
          </span>
          <p className="text-foreground font-medium">
            {filter === "all" ? t("empty") : t("emptyUnread")}
          </p>
          {filter === "all" && <p>{t("emptyHint")}</p>}
        </div>
      )}
      <ul
        className="divide-border min-h-0 divide-y overflow-y-auto overscroll-contain"
        aria-label={t("title")}
      >
        {shown.map((item) => (
          <InboxRow
            key={item.id}
            item={item}
            look={look(item.source)}
            onOpen={() => open(item)}
            onRemove={() => remove.mutate({ path: { id: item.id } })}
            busy={buttons.busy}
            onPress={(button) => {
              if (!item.read) markRead.mutate({ path: { id: item.id } });
              void buttons.press(item, button);
            }}
          />
        ))}
      </ul>
    </div>
  );
}
