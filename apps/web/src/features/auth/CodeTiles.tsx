"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { motion } from "motion/react";
import { DoneMark } from "./DoneMark";

export function CodeTiles({ code, done }: { code: string; done: boolean }) {
  return (
    <ol className="grid grid-cols-6 gap-2" aria-label={code.split("").join(" ")}>
      {code.split("").map((digit, index) => (
        <motion.li
          // the position is the identity: the code never reorders
          key={`${index}:${digit}`}
          initial={{ opacity: 0, y: 14, scale: 0.86 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.06 * index, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "relative grid aspect-[4/5] place-items-center overflow-hidden rounded-small border font-mono text-[30px] font-semibold tabular-nums",
            "transition-colors duration-300",
            done
              ? "border-[color-mix(in_oklab,var(--success)_55%,transparent)] bg-[color-mix(in_oklab,var(--success)_14%,transparent)] text-success"
              : "border-border-strong bg-surface-warm text-foreground",
          )}
        >
          {!done && (
            <span
              aria-hidden="true"
              className="mosaic-glow pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(90%_70%_at_50%_0%,color-mix(in_oklab,var(--accent)_38%,transparent),transparent_70%)] opacity-0 animate-[tile-glow_2.4s_ease-in-out_infinite]"
              style={{ animationDelay: `${index * 0.18}s` }}
            />
          )}
          <span className="relative">{done ? <DoneMark delay={0.07 * index} /> : digit}</span>
        </motion.li>
      ))}
    </ol>
  );
}
