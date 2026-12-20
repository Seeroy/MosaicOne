"use client";

import { completeCalendarLayerItemMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowUUpLeft, CheckCircle, Circle } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { toastStore } from "@/shared/toast/toast-store";
import { type GridItem, isDone } from "./calendar-items";

export function useLayerTick() {
  const host = useTranslations("moduleHost");
  const client = useQueryClient();
  const complete = useMutation({ ...completeCalendarLayerItemMutation(), meta: OWN_FEEDBACK });

  const set = async (layer: string, itemId: string, done: boolean): Promise<boolean> => {
    try {
      await complete.mutateAsync({ path: { layer }, body: { itemId, done } });
      return true;
    } catch (error: unknown) {
      toastStore.fail(toProblem(error));
      return false;
    } finally {
      await client.invalidateQueries();
    }
  };

  const toggle = async (layer: string, itemId: string, done: boolean): Promise<void> => {
    if (await set(layer, itemId, done))
      toastStore.show(host("done"), {
        label: host("undo"),
        icon: ArrowUUpLeft,
        onClick: () => void set(layer, itemId, !done),
      });
  };

  return { toggle, busy: complete.isPending };
}

export const isTickable = (item: GridItem): boolean =>
  item.source.kind === "layer" &&
  item.source.layer.completable &&
  item.source.item.done !== undefined;

/** Renders nothing for items that cannot be done */
export function LayerTick({ item }: { item: GridItem }) {
  const t = useTranslations("calendar.layers");
  const { toggle, busy } = useLayerTick();
  const source = item.source.kind === "layer" ? item.source : null;
  if (!source?.layer.completable || source.item.done === undefined) return null;
  const done = isDone(item);
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      className="size-6 shrink-0 rounded-full"
      disabled={busy}
      aria-pressed={done}
      aria-label={`${done ? t("untick") : t("tick")}: ${item.title}`}
      onClick={() => void toggle(source.layer.key, source.item.id, !done)}
    >
      {done ? <CheckCircle weight="fill" className="text-success" /> : <Circle weight="bold" />}
    </Button>
  );
}
