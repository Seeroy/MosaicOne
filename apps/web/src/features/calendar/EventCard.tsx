"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { MapPin } from "@phosphor-icons/react";
import type { PointerEvent as ReactPointerEvent, KeyboardEvent as ReactKeyboardEvent } from "react";
import { BlockControls } from "./BlockControls";
import { formatClock } from "./calendar-dates";
import { segmentsOn, type GridItem, locationOf, canMove } from "./calendar-items";
import { EventIcons } from "./EventIcons";
import { isTickable } from "./LayerTick";
import { eventClass } from "./event-class.ts";

export function EventCard({
  segment,
  top,
  height,
  column,
  columns,
  past,
  hour24,
  dragged,
  resizable,
  onOpen,
  onGrab,
  onStretch,
  onKey,
}: {
  segment: ReturnType<typeof segmentsOn>[number];
  top: number;
  height: number;
  column: number;
  columns: number;
  past: boolean;
  hour24: boolean;
  /** being dragged: the original card stays, faded */
  dragged: boolean;
  /** the item ends on this card, so it can be resized here */
  resizable: boolean;
  onOpen: (item: GridItem) => void;
  onGrab: (event: ReactPointerEvent, item: GridItem) => void;
  onStretch: (event: ReactPointerEvent, item: GridItem) => void;
  onKey: (event: ReactKeyboardEvent, item: GridItem) => void;
}) {
  const { item } = segment;
  const location = locationOf(item);
  const short = height < 34;
  const ticked = isTickable(item);
  return (
    <div
      className="group absolute"
      style={{
        top,
        height,
        left: `calc(${(column / columns) * 100}% + 1px)`,
        width: `calc(${100 / columns}% - 3px)`,
      }}
    >
      <button
        type="button"
        data-cal={item.color}
        onClick={(click) => {
          click.stopPropagation();
          onOpen(item);
        }}
        onPointerDown={(event) => {
          event.stopPropagation();
          if (canMove(item)) onGrab(event, item);
        }}
        onKeyDown={(event) => onKey(event, item)}
        className={cn(
          eventClass(item, past),
          "flex size-full min-w-0 flex-col overflow-hidden px-1.5 py-0.5 [-webkit-touch-callout:none]",
          // a tickable block leaves room for the tick and is drawn as a plan
          ticked && "border border-l-[3px] border-dashed border-(--c) pl-8",
          ticked && "bg-[color-mix(in_oklab,var(--c)_14%,var(--surface-solid))]",
          canMove(item) && "cursor-grab",
          dragged && "opacity-40",
        )}
      >
        <span className="flex min-w-0 items-center gap-1 text-[12.5px] leading-tight font-medium">
          <span className="truncate">{item.title}</span>
          <EventIcons item={item} />
          {short && (
            <span className="text-muted-foreground ml-auto shrink-0 font-mono text-[11px] font-normal">
              {formatClock(segment.startMin, hour24)}
            </span>
          )}
        </span>
        {!short && (
          <>
            <span className="text-muted-foreground font-mono text-[11px]">
              {formatClock(segment.startMin, hour24)}–{formatClock(segment.endMin % 1440, hour24)}
            </span>
            {height >= 64 && location !== "" && (
              <span className="text-muted-foreground mt-0.5 flex items-center gap-1 truncate text-[11px]">
                <MapPin weight="duotone" className="size-3 shrink-0" aria-hidden="true" />
                {location}
              </span>
            )}
          </>
        )}
        {resizable && (
          <span
            aria-hidden="true"
            onPointerDown={(event) => {
              event.stopPropagation();
              onStretch(event, item);
            }}
            onClick={(click) => click.stopPropagation()}
            className="absolute inset-x-0 bottom-0 flex h-2 cursor-ns-resize touch-none items-end justify-center pointer-coarse:h-3"
          >
            <span className="mb-0.5 h-0.5 w-6 rounded-full bg-(--c) opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-70" />
          </span>
        )}
      </button>
      {ticked && <BlockControls item={item} short={short} />}
    </div>
  );
}
