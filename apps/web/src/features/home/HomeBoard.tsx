"use client";

import { BentoBoard, type BentoForm } from "@mosaic/ui/components/bento-board";
import { BentoItem } from "@mosaic/ui/components/bento-item";
import type { BentoSize } from "@mosaic/ui/lib/bento";
import { useIsPhone } from "@mosaic/ui/lib/useIsPhone";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDrafts } from "@/features/drafts/useDrafts";
import { useModuleDrafts } from "@/features/module-drafts/useModuleDrafts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import {
  addWidget,
  forgetWidget,
  removeWidget,
  reorderShown,
  resizeWidget,
  stepWidget,
} from "./board-model";
import { BoardToolbar } from "./BoardToolbar";
import { EditedWidget } from "./EditedWidget";
import { editWidgetModal } from "./EditWidgetDialog";
import { type BoardWidget, useBoardWidgets } from "./useBoardWidgets";
import { useHomeBoard } from "./useHomeBoard";
import { WidgetCard } from "./WidgetCard";
import { WidgetCatalog } from "./WidgetCatalog";
import { editableOf } from "./widget-edit";
import type { DayData } from "./widgets";

/** Phone and wide screens have separate layouts (ADR-0045) */
export function HomeBoard({ day }: { day: DayData }) {
  const t = useTranslations("home.widgets");
  const form: BentoForm = useIsPhone() ? "phone" : "wide";
  const { board, error, change, offerRestore } = useHomeBoard();
  const widgets = useBoardWidgets(board, day);
  const drafts = useDrafts();
  const moduleDrafts = useModuleDrafts();
  const waiting =
    drafts.drafts.length > 0 ||
    moduleDrafts.drafts.length > 0 ||
    drafts.problem !== null ||
    moduleDrafts.error !== null;
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);

  const layout = board?.[form] ?? [];
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  // widgets of disabled modules keep their place and come back later
  const shown = layout.filter((item) => {
    const widget = byId.get(item.id);
    return widget && (editing || waiting || !widget.onlyWhenWaiting);
  });
  const ids = shown.map((item) => item.id);

  const edit = async (id: string): Promise<void> => {
    const widget = board && editableOf(board, id);
    if (!widget) return;
    const previous = await editWidgetModal.open({ widget });
    if (previous) offerRestore(t("changed", { name: widget.title }), previous);
  };

  const resize = (widget: BoardWidget, size: BentoSize): void => {
    change({ [form]: resizeWidget(layout, widget.id, size) }, t("resized", { name: widget.title }));
  };

  return (
    <section
      aria-label={t("title")}
      data-tour="home-board"
      className="flex flex-col gap-3 sm:gap-4"
    >
      <BoardToolbar
        form={form}
        editing={editing}
        ready={board !== undefined}
        standard={board?.standard[form] ?? true}
        onEdit={setEditing}
        onAdd={() => setAdding(true)}
        onReset={() => change({ [form]: null }, t("wasReset"))}
      />
      <FailureNotice error={error} />
      {board && shown.length === 0 && <p className="text-muted-foreground text-sm">{t("empty")}</p>}
      <BentoBoard
        ids={ids}
        form={form}
        editing={editing}
        onOrder={(order) => change({ [form]: reorderShown(layout, order) }, t("moved"))}
      >
        {(order) =>
          order.map((id, index) => {
            const widget = byId.get(id);
            const item = layout.find((candidate) => candidate.id === id);
            if (!widget || !item) return null;
            return (
              <BentoItem
                key={id}
                id={id}
                size={item}
                resizeLabel={t("resize", { name: widget.title })}
                onResize={(size) => resize(widget, size)}
              >
                {(handle) =>
                  editing ? (
                    <EditedWidget
                      widget={widget}
                      handle={handle}
                      size={item}
                      columns={form === "wide" ? 4 : 2}
                      first={index === 0}
                      last={index === order.length - 1}
                      onStep={(by) =>
                        change(
                          { [form]: stepWidget(layout, ids, id, by) },
                          t("movedNamed", { name: widget.title }),
                        )
                      }
                      onResize={(size) => resize(widget, size)}
                      onChange={widget.group === "own" ? () => void edit(id) : undefined}
                      onRemove={() =>
                        change(
                          { [form]: removeWidget(layout, id) },
                          t("removed", { name: widget.title }),
                        )
                      }
                    />
                  ) : (
                    <WidgetCard widget={widget} fixed={item.h > 0} />
                  )
                }
              </BentoItem>
            );
          })
        }
      </BentoBoard>
      <WidgetCatalog
        open={adding}
        onOpenChange={setAdding}
        widgets={widgets}
        placed={new Set(layout.map((item) => item.id))}
        onAdd={(widget) => {
          if (board)
            change(
              { [form]: addWidget(board, widget.id, form) },
              t("added", { name: widget.title }),
            );
        }}
        onDelete={(widget) => {
          if (board) change(forgetWidget(board, widget.id), t("deleted", { name: widget.title }));
        }}
      />
    </section>
  );
}
