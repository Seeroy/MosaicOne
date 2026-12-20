"use client";

import { SwipeBackdrop } from "@mosaic/ui/components/swipe-backdrop";
import { SwipeMenu } from "@mosaic/ui/components/swipe-menu";
import { swipeSide } from "@mosaic/ui/lib/swipe";
import type { SwipeAction } from "@mosaic/ui/lib/swipe-action";
import { cn } from "@mosaic/ui/lib/utils";
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { type ReactNode, useRef } from "react";

/** A list row pulled aside by a finger to act on it, with the same actions behind a menu (GUIDELINES 9.2) */
export function SwipeRow({
  start,
  end,
  children,
  className,
}: {
  /** comes out when the row is pulled to the right */
  start?: SwipeAction | undefined;
  /** comes out when the row is pulled to the left */
  end?: SwipeAction | undefined;
  children: ReactNode;
  className?: string;
}) {
  const x = useMotionValue(0);
  const still = useReducedMotion();
  const controls = useDragControls();
  const pulled = useRef(false);
  const startShown = useTransform(x, (offset) => (offset > 0 ? "visible" : "hidden"));
  const endShown = useTransform(x, (offset) => (offset < 0 ? "visible" : "hidden"));
  const actions = [start, end].filter((action) => action !== undefined);

  return (
    <div className={cn("rounded-control relative overflow-hidden", className)}>
      {start && (
        <motion.div style={{ visibility: startShown }}>
          <SwipeBackdrop action={start} side="start" />
        </motion.div>
      )}
      {end && (
        <motion.div style={{ visibility: endShown }}>
          <SwipeBackdrop action={end} side="end" />
        </motion.div>
      )}
      <motion.div
        drag="x"
        dragControls={controls}
        dragListener={false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: end ? 0.7 : 0, right: start ? 0.7 : 0 }}
        dragMomentum={false}
        style={{ x, touchAction: "pan-y" }}
        // a mouse selects text and clicks, it has the menu
        onPointerDown={(event) => {
          pulled.current = false;
          if (event.pointerType !== "mouse") controls.start(event);
        }}
        onDragStart={() => {
          pulled.current = true;
        }}
        onDragEnd={(_, info) => {
          const side = swipeSide(info.offset.x, info.velocity.x);
          void animate(
            x,
            0,
            still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 },
          );
          if (side === "start") start?.run();
          if (side === "end") end?.run();
        }}
        // letting go of a pulled row must not open it
        onClickCapture={(event) => {
          if (!pulled.current) return;
          pulled.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        className="bg-surface-solid relative flex items-center gap-1 pr-2"
      >
        <div className="min-w-0 flex-1">{children}</div>
        {actions.length > 0 && <SwipeMenu actions={actions} />}
      </motion.div>
    </div>
  );
}
