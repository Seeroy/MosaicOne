"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { DotsSixVertical } from "@phosphor-icons/react";
import { MotionConfig, Reorder, useDragControls } from "motion/react";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

const Dropped = createContext<() => void>(() => undefined);

/** the order is reported once on drop, the keyboard way is up to the caller (after Cult UI, MIT) */
export function SortableList({
  ids,
  onOrder,
  children,
  className,
}: {
  ids: readonly string[];
  onOrder: (ids: string[]) => void;
  /** the items in the order given to it */
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const [order, setOrder] = useState<string[]>([...ids]);
  const joined = ids.join("\n");
  // what comes from outside wins: another device, the agent, an item added or removed
  useEffect(() => setOrder(joined === "" ? [] : joined.split("\n")), [joined]);
  const latest = useRef(order);
  latest.current = order;
  const drop = (): void => {
    if (latest.current.join("\n") !== joined) onOrder(latest.current);
  };
  return (
    <MotionConfig reducedMotion="user">
      <Dropped value={drop}>
        <Reorder.Group axis="y" values={order} onReorder={setOrder} className={className}>
          {order.map((id) => children(id))}
        </Reorder.Group>
      </Dropped>
    </MotionConfig>
  );
}

export function SortableItem({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const controls = useDragControls();
  const drop = useContext(Dropped);
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={drop}
      className={cn("relative flex list-none items-center gap-2", className)}
    >
      {/* only the handle drags: the rest stays pressable and the page still scrolls under a finger */}
      <span
        aria-hidden="true"
        onPointerDown={(event) => controls.start(event)}
        className="text-meta flex shrink-0 cursor-grab touch-none active:cursor-grabbing"
      >
        <DotsSixVertical className="size-4" />
      </span>
      {children}
    </Reorder.Item>
  );
}
