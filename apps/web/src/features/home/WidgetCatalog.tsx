"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { CatalogRow } from "./CatalogRow";
import type { BoardWidget } from "./useBoardWidgets";

const GROUPS = ["core", "module", "own"] as const;

/** A widget stays listed after it is added */
export function WidgetCatalog({
  open,
  onOpenChange,
  widgets,
  placed,
  onAdd,
  onDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  widgets: readonly BoardWidget[];
  placed: ReadonlySet<string>;
  onAdd: (widget: BoardWidget) => void;
  onDelete: (widget: BoardWidget) => void;
}) {
  const t = useTranslations("home.widgets");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("catalog")}</DialogTitle>
        </DialogHeader>
        {GROUPS.map((group) => {
          const found = widgets.filter((widget) => widget.group === group);
          if (found.length === 0 && group !== "own") return null;
          return (
            <section key={group} className="flex flex-col gap-1.5">
              <h3 className="text-meta font-mono text-[11px] tracking-[0.14em] uppercase">
                {t(`groups.${group}`)}
              </h3>
              {found.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("noOwn")}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {found.map((widget) => (
                    <CatalogRow
                      key={widget.id}
                      widget={widget}
                      placed={placed.has(widget.id)}
                      onAdd={() => onAdd(widget)}
                      onDelete={group === "own" ? () => onDelete(widget) : null}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </DialogContent>
    </Dialog>
  );
}
