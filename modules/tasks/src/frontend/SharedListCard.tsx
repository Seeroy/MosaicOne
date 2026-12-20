import { ListChecks } from "@phosphor-icons/react";
import { Card } from "@mosaic/ui/components/ui/card";
import type { SharedList } from "./shared-api.ts";
import type { Strings } from "./strings.ts";

/** One list somebody shared, named with its owner; a press opens it */
export function SharedListCard({
  list,
  t,
  onOpen,
}: {
  list: SharedList;
  t: Strings;
  onOpen: () => void;
}) {
  return (
    <Card className="p-0">
      <button
        type="button"
        onClick={onOpen}
        className="focus-visible:ring-ring hover:bg-surface-warm rounded-card flex items-center gap-3.5 p-3.5 text-left outline-none transition-colors focus-visible:ring-2 motion-reduce:transition-none"
      >
        <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
          <ListChecks weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium">{list.name}</span>
          <span className="text-muted-foreground text-[13px]">
            {t.sharedOwner.replace("{name}", list.owner)} ·{" "}
            {t.sharedOpen.replace("{count}", String(list.open))}
            {list.level === "write" ? ` · ${t.sharedCanEdit}` : ""}
          </span>
        </span>
      </button>
    </Card>
  );
}
