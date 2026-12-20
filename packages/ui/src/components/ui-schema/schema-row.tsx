import type { RowNode } from "@mosaic/renderer";
import { cn } from "@mosaic/ui/lib/utils";
import { Badge } from "./schema-badge.tsx";
import { Buttons } from "./buttons.tsx";
import { resolveIcon } from "../../lib/icons.ts";
import { SchemaLink } from "./schema-link.tsx";
import { TONE_FILL, TONE_TEXT } from "./tone.ts";

export function Row({ row }: { row: RowNode }) {
  const IconComponent = resolveIcon(row.icon);
  const tone = row.tone ?? "mut";
  return (
    <div className="flex items-center gap-3">
      {row.icon !== undefined && (
        <span
          className={cn(
            "rounded-small grid size-9 shrink-0 place-items-center",
            TONE_FILL[tone],
            TONE_TEXT[tone],
          )}
        >
          <IconComponent weight="duotone" className="size-[18px]" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[14px] leading-snug font-medium",
            row.note === undefined && "truncate",
            row.tone && TONE_TEXT[tone],
          )}
        >
          {row.to === undefined ? row.title : <SchemaLink label={row.title} to={row.to} />}
        </p>
        {row.note && <p className="mt-0.5 text-[13px] leading-snug">{row.note}</p>}
        {row.meta && <p className="text-muted-foreground truncate text-xs">{row.meta}</p>}
        {/* a row with a second line is tall already: its buttons go under the text, which keeps the full width */}
        {row.note !== undefined && row.actions && row.actions.length > 0 && (
          <div className="mt-1.5">
            <Buttons buttons={row.actions} compact />
          </div>
        )}
      </div>
      {row.badges?.map((badge, index) => (
        // oxlint-disable-next-line react/no-array-index-key
        <Badge key={index} node={badge} />
      ))}
      {row.note === undefined && row.actions && row.actions.length > 0 && (
        <Buttons buttons={row.actions} compact />
      )}
    </div>
  );
}
