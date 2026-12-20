import { Button } from "@mosaic/ui/components/ui/button";
import type { Strings } from "./strings.ts";
import type { ListInfo } from "./tasks-api.ts";

export function ListFilter({
  lists,
  open,
  chosen,
  t,
  onChoose,
}: {
  lists: readonly ListInfo[];
  /** open tasks of all lists together */
  open: number | undefined;
  chosen: string | null;
  t: Strings;
  onChoose: (id: string | null) => void;
}) {
  return (
    <div role="group" aria-label={t.listLabel} className="flex flex-wrap gap-1.5">
      {[{ id: null, name: t.allLists, open }, ...lists].map((item) => (
        <Button
          key={item.id ?? "all"}
          size="sm"
          variant={chosen === item.id ? "secondary" : "ghost"}
          aria-pressed={chosen === item.id}
          className={chosen === item.id ? "bg-accent-soft border-transparent" : ""}
          onClick={() => onChoose(item.id)}
        >
          {item.name}
          <span className="text-meta font-mono text-[11px]">{item.open}</span>
        </Button>
      ))}
    </div>
  );
}
