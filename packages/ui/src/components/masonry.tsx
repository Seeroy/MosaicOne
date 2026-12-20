"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";

const ROW = 4;
const GAP = 12;
const GUESSED_ROWS = 32;

/** tiny grid rows instead of CSS columns keep the reading and tab order left to right */
export function Masonry({
  children,
  className,
  "aria-label": label,
}: {
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-3 [grid-auto-rows:4px]",
        className,
      )}
    >
      {children}
    </ul>
  );
}

export function MasonryItem({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(GUESSED_ROWS);

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = (): void => setRows(Math.ceil((node.offsetHeight + GAP) / ROW));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <li style={{ gridRowEnd: `span ${rows}` }}>
      <div ref={box}>{children}</div>
    </li>
  );
}

/** The face of a card that opens something: the whole of it is one button */
export const masonryCard =
  "bg-surface-solid border-border rounded-card hover:border-border-strong focus-visible:ring-ring flex w-full min-w-0 flex-col gap-2 border p-4 text-left shadow-(--elev-card) outline-none transition-colors focus-visible:ring-2";
