"use client";

import { createContext, type RefObject, useContext, useEffect } from "react";

/** false keeps the person on the step, which then says what went wrong */
export type BeforeLeave = () => Promise<boolean>;

export const LeaveGuard = createContext<RefObject<BeforeLeave | null> | null>(null);

/** What a step with unsaved input does before the wizard moves away from it */
export function useBeforeLeave(handler: BeforeLeave): void {
  const guard = useContext(LeaveGuard);
  useEffect(() => {
    if (!guard) return;
    guard.current = handler;
    return () => {
      guard.current = null;
    };
  });
}
