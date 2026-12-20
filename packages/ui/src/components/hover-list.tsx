"use client";

import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import type { ReactElement, ReactNode } from "react";

/** One surface that travels under the pointer between the `HoverItem` rows inside; nothing moves on touch */
export function HoverList({ children }: { children: ReactNode }) {
  return (
    <Highlight controlledItems hover className="bg-surface-warm rounded-control inset-0">
      {children}
    </Highlight>
  );
}

/** A row of a `HoverList`; its only child carries the content and keeps no hover fill of its own */
export function HoverItem({ id, children }: { id: string; children: ReactElement }) {
  return (
    <HighlightItem<"li"> as="li" value={id}>
      {children}
    </HighlightItem>
  );
}
