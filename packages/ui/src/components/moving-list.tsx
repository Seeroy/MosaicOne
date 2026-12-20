"use client";

import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import type { ReactNode, Ref } from "react";

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

/** lists whose items move between them, like cards of a board (after the Cult UI kanban, MIT) */
export function MovingGroup({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>{children}</LayoutGroup>
    </MotionConfig>
  );
}

export function MovingList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={className}>
      <AnimatePresence initial={false} mode="popLayout">
        {children}
      </AnimatePresence>
    </ul>
  );
}

/** `id` is what the item keeps while it moves from one list of the group to another */
export function MovingItem({
  id,
  children,
  ref,
}: {
  id: string;
  children: ReactNode;
  ref?: Ref<HTMLLIElement>;
}) {
  return (
    <motion.li
      {...(ref !== undefined && { ref })}
      layout
      layoutId={id}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={SPRING}
      className="list-none"
    >
      {children}
    </motion.li>
  );
}
