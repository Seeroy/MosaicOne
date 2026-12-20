"use client";

import { setMissedCount } from "@mosaic/ui/lib/page-title";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";
import { appPathOf } from "@/shared/telegram/paths.ts";
import { toastStore } from "@/shared/toast/toast-store.ts";
import { AskedDraftDialog } from "./AskedDraftDialog.tsx";
import { arrivalsOf } from "./arrivals.ts";
import { inbox } from "./inbox-store.ts";
import { playSound } from "./sound.ts";
import { useNotifications } from "./useNotifications.ts";
import { useSourceLook } from "./useSourceLook.ts";

/** A notice on a visible tab, sound and title counter on a hidden one */
export function NotificationsLive() {
  const router = useRouter();
  const look = useSourceLook();
  const { notifications, loading, markRead } = useNotifications();
  const seen = useRef<Set<string> | null>(null);
  const missed = useRef(0);

  const announce = useEffectEvent((): void => {
    const arrived = arrivalsOf(seen.current, notifications);
    seen.current = new Set([...(seen.current ?? []), ...notifications.map((item) => item.id)]);
    if (arrived.length === 0) return;
    if (document.hidden) {
      missed.current += arrived.length;
      setMissedCount(missed.current);
      playSound();
      return;
    }
    // the open list already shows them
    if (inbox.isOpen()) return;
    for (const item of arrived.slice(0, 3)) {
      const link = appPathOf(item.link);
      toastStore.push({
        type: "info",
        message: item.title,
        ...(item.body !== "" && { description: item.body }),
        icon: look(item.source).icon,
        onOpen: () => {
          markRead.mutate({ path: { id: item.id } });
          if (link === null) inbox.set(true);
          else router.push(link);
        },
      });
    }
  });

  useEffect(() => {
    if (!loading) announce();
  }, [loading, notifications]);

  useEffect(() => {
    const onVisible = (): void => {
      if (document.hidden || missed.current === 0) return;
      missed.current = 0;
      setMissedCount(0);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return <AskedDraftDialog />;
}
