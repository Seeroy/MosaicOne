"use client";

import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";

/** a screen reader gets the value itself, nothing moves with reduced motion (after Cult UI, MIT) */
export function RollingNumber({
  value,
  format,
}: {
  value: number;
  format: (value: number) => string;
}) {
  const still = useReducedMotion();
  const spring = useSpring(0, { mass: 0.8, stiffness: 120, damping: 22 });
  const shown = useTransform(spring, (current) =>
    format(Math.abs(current - value) < Math.abs(value) / 1000 ? value : current),
  );
  useEffect(() => spring.set(value), [spring, value]);
  if (still) return <span>{format(value)}</span>;
  return (
    <>
      <motion.span aria-hidden="true">{shown}</motion.span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
