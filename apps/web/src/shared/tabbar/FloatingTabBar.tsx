"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useKeyboardOpen } from "./useKeyboardOpen.ts";

const SLIDE = { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] } as const;

/** The pill of tabs over the bottom of a phone or the Mini App; screens make room for it by `data-tabbar` */
export function FloatingTabBar({
  frame,
  label,
  count,
  active,
  tour,
  className,
  children,
}: {
  frame: "web" | "miniapp";
  label: string;
  count: number;
  /** the marked cell, -1 for none */
  active: number;
  tour?: string;
  className?: string;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const typing = useKeyboardOpen();
  return (
    <nav
      aria-label={label}
      data-tour={tour}
      data-tabbar={typing ? undefined : frame}
      className={cn(
        "bg-surface-solid border-border-strong absolute inset-x-3 bottom-(--tabbar-offset) z-30 mx-auto h-(--tabbar-height) max-w-[480px] rounded-full border p-1 shadow-md",
        className,
        typing && "hidden",
      )}
    >
      <div
        className="relative grid h-full"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {active >= 0 && (
          <motion.span
            aria-hidden="true"
            className="bg-accent-soft absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${100 / count}%` }}
            initial={false}
            animate={{ x: `${active * 100}%` }}
            transition={still ? { duration: 0 } : SLIDE}
          />
        )}
        {children}
      </div>
    </nav>
  );
}
