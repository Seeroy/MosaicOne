import { useState } from "react";

interface Shown<T> {
  value: T;
  opening: number;
  open: boolean;
}

const isPlainObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

// screens build the value during render, so a new object with the same fields is not another thing
function isSameThing(one: unknown, other: unknown): boolean {
  if (Object.is(one, other)) return true;
  if (!isPlainObject(one) || !isPlainObject(other)) return false;
  const fields = new Map(Object.entries(one));
  const entries = Object.entries(other);
  return (
    fields.size === entries.length &&
    entries.every(([name, value]) => fields.has(name) && Object.is(fields.get(name), value))
  );
}

export function nextShown<T>(shown: Shown<T> | null, value: T | null): Shown<T> | null {
  if (value === null) return shown?.open ? { ...shown, open: false } : shown;
  if (shown?.open && isSameThing(shown.value, value)) return shown;
  return { value, opening: (shown?.opening ?? 0) + 1, open: true };
}

/** `opening` goes up with each opening so the form is fresh, the last value stays while the window closes */
export function useLastOpened<T>(value: T | null): { value: T; opening: number } | null {
  const [shown, setShown] = useState(() => nextShown(null, value));
  const next = nextShown(shown, value);
  if (next !== shown) setShown(next);
  return next;
}
