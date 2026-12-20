"use client";

import { Dialog } from "@base-ui/react/dialog";
import { type Box, CARD_MARGIN, placeCard, type Size } from "@mosaic/ui/lib/place-card";
import { cn } from "@mosaic/ui/lib/utils";
import { useViewport } from "@mosaic/ui/lib/useViewport";
import { type ReactNode, type RefObject, useCallback, useEffect, useState } from "react";

/** how far the light reaches beyond the target */
const HALO = 6;

const MOVE =
  "transition-[top,left,width,height] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none";

function litBox(target: Box, viewport: Size): Box {
  const top = Math.max(target.top - HALO, 2);
  const left = Math.max(target.left - HALO, 2);
  return {
    top,
    left,
    width: Math.min(target.left + target.width + HALO, viewport.width - 2) - left,
    height: Math.min(target.top + target.height + HALO, viewport.height - 2) - top,
  };
}

/** without a target it is a plain window in the middle, only Esc dismisses it */
export function Spotlight({
  target,
  title,
  text,
  header,
  initialFocus,
  onDismiss,
  children,
}: {
  /** in viewport coordinates; null when there is nothing to light */
  target: Box | null;
  title: string;
  text: string;
  /** the row over the title */
  header: ReactNode;
  initialFocus: RefObject<HTMLButtonElement | null>;
  onDismiss: () => void;
  /** under the text: progress and buttons */
  children: ReactNode;
}) {
  const viewport = useViewport();
  const [card, setCard] = useState<Size | null>(null);
  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const read = (): void => setCard({ width: element.offsetWidth, height: element.offsetHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // the first place is taken at once; only the moves after it are animated
  const [placed, setPlaced] = useState(false);
  const measured = card !== null;
  useEffect(() => {
    if (!measured) return;
    const frame = requestAnimationFrame(() => setPlaced(true));
    return () => cancelAnimationFrame(frame);
  }, [measured]);

  const at = card ? placeCard(target, card, viewport, viewport.insets) : null;
  const lit = target ? litBox(target, viewport) : null;

  return (
    <Dialog.Root open disablePointerDismissal onOpenChange={(open) => !open && onDismiss()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={cn("fixed inset-0 z-50", !lit && "bg-black/55")} />
        {lit && (
          <div
            aria-hidden="true"
            style={lit}
            className={cn(
              "rounded-control ring-primary pointer-events-none fixed z-50 shadow-[0_0_0_200vmax_rgb(0_0_0/0.55)] ring-2",
              MOVE,
            )}
          />
        )}
        <Dialog.Popup
          ref={measure}
          initialFocus={initialFocus}
          // unseen but focusable until it is measured and has a place
          style={at ?? { top: CARD_MARGIN, left: CARD_MARGIN, opacity: 0 }}
          className={cn(
            "bg-surface-solid text-foreground rounded-card fixed z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] flex-col gap-3 overflow-y-auto p-4 shadow-(--elev-raised) outline-none sm:w-[360px] sm:p-5",
            placed && MOVE,
          )}
        >
          {header}
          <div className="flex flex-col gap-1.5" aria-live="polite">
            <Dialog.Title className="text-[17px] leading-snug font-semibold">{title}</Dialog.Title>
            <Dialog.Description className="text-muted-foreground text-[13.5px] leading-relaxed">
              {text}
            </Dialog.Description>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
