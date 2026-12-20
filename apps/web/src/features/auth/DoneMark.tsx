"use client";

import { Check } from "@phosphor-icons/react";
import { motion } from "motion/react";

export function DoneMark({ delay }: { delay: number }) {
  return (
    <motion.span
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay, type: "spring", stiffness: 420, damping: 22 }}
      className="block"
    >
      <Check weight="bold" className="size-6" />
    </motion.span>
  );
}
