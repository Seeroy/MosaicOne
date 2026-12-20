"use client";

import { useCallback, useInsertionEffect, useRef } from "react";

/** One identity for the life of the component, for the props of memoised rows; not for calls during render */
export function useStableCallback<Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
): (...args: Args) => Result {
  const latest = useRef(callback);
  useInsertionEffect(() => {
    latest.current = callback;
  });
  return useCallback((...args: Args) => latest.current(...args), []);
}
