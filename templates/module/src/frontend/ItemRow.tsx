import { useT } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { Trash } from "@phosphor-icons/react";
import type { Item } from "./items-api.ts";

/** A thing of the list; the one a link or a reminder points at is outlined */
export function ItemRow({
  item,
  linked,
  onRemove,
}: {
  item: Item;
  linked: boolean;
  onRemove: () => void;
}) {
  const t = useT();
  return (
    <Card
      aria-current={linked ? "true" : undefined}
      className={cn("flex-row items-center gap-3 p-4", linked && "border-primary")}
    >
      <span className="min-w-0 flex-1 text-[15px] break-words">{item.title}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("delete", { title: item.title })}
        onClick={onRemove}
      >
        <Trash />
      </Button>
    </Card>
  );
}
