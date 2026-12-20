"use client";

import { useEffect, useState } from "react";

const TICK_MS = 250;

/** Never more than `wholeMs`, even if the local clock is behind */
export function useCountdown(until: string, wholeMs: number): number {
  const left = (): number =>
    Math.ceil(Math.min(Math.max(Date.parse(until) - Date.now(), 0), wholeMs) / 1000);
  const [seconds, setSeconds] = useState(left);

  useEffect(() => {
    setSeconds(left());
    const timer = setInterval(() => setSeconds(left()), TICK_MS);
    return () => clearInterval(timer);
    // `left` reads nothing but the two values below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until, wholeMs]);

  return seconds;
}
