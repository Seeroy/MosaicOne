"use client";

import { ArrowsClockwise, CheckCircle } from "@phosphor-icons/react";
import { type GridItem, eventOf, isDone } from "./calendar-items";

export function EventIcons({ item }: { item: GridItem }) {
  const occurrence = eventOf(item);
  return (
    <>
      {occurrence?.recurring && (
        <ArrowsClockwise
          weight="bold"
          className="text-muted-foreground size-2.5 shrink-0"
          aria-hidden="true"
        />
      )}
      {isDone(item) && (
        <CheckCircle weight="fill" className="size-3 shrink-0 text-(--c)" aria-hidden="true" />
      )}
    </>
  );
}
