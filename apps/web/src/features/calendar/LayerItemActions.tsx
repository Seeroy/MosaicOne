"use client";

import {
  type CalendarLayer,
  type CalendarLayerItem,
  runModuleActionMutation,
  schemas,
  undoModuleDraftMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowUUpLeft, CheckCircle, Circle, Lightning } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { toastStore } from "@/shared/toast/toast-store";
import { useLayerTick } from "./LayerTick";

/** Runs a module button on a layer item, with undo */
export function useLayerAction(layer: CalendarLayer, onDone: () => void) {
  const t = useTranslations("calendar.layers");
  const host = useTranslations("moduleHost");
  const client = useQueryClient();
  const action = useMutation({ ...runModuleActionMutation(), meta: OWN_FEEDBACK });
  const undo = useMutation({ ...undoModuleDraftMutation(), meta: OWN_FEEDBACK });
  const refresh = () => client.invalidateQueries();

  const guarded = async (work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch (error: unknown) {
      toastStore.fail(toProblem(error));
    }
    await refresh();
  };

  const press = (wanted: NonNullable<CalendarLayerItem["actions"]>[number]): Promise<void> =>
    guarded(async () => {
      const answer = await action.mutateAsync({
        body: schemas.zModuleAction.parse({
          module: layer.module,
          tool: wanted.tool,
          input: wanted.input ?? {},
        }),
      });
      const written = answer.draft;
      if (answer.outcome === "confirm") toastStore.show(t("waiting"));
      else if (written)
        toastStore.show(host("done"), {
          label: host("undo"),
          icon: ArrowUUpLeft,
          onClick: () =>
            void guarded(async () => {
              await undo.mutateAsync({ path: { id: written.id } });
            }),
        });
      onDone();
    });

  return { press, busy: action.isPending };
}

export function LayerItemActions({
  item,
  layer,
  onDone,
}: {
  item: CalendarLayerItem;
  layer: CalendarLayer;
  onDone: () => void;
}) {
  const t = useTranslations("calendar.layers");
  const tick = useLayerTick();
  const { press, busy: acting } = useLayerAction(layer, onDone);
  const busy = tick.busy || acting;

  const toggle = async (): Promise<void> => {
    await tick.toggle(layer.key, item.id, item.done !== true);
    onDone();
  };

  const tickable = layer.completable && item.done !== undefined;
  if (!tickable && !item.actions?.length) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {tickable && (
        <Button size="sm" variant="primary" disabled={busy} onClick={() => void toggle()}>
          {item.done ? <Circle weight="bold" /> : <CheckCircle weight="bold" />}
          {item.done ? t("untick") : t("tick")}
        </Button>
      )}
      {item.actions?.map((wanted) => (
        <Button key={wanted.label} size="sm" disabled={busy} onClick={() => void press(wanted)}>
          <Lightning weight="duotone" />
          {wanted.label}
        </Button>
      ))}
    </div>
  );
}
