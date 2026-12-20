"use client";

import { Fragment, useEffect, useRef } from "react";
import { closeAllModals, topModalKey, useModalStore } from "./store.ts";

/** Draws the stack of open windows; mounted once, inside the providers the windows need */
export function ModalRoot({
  location,
}: {
  /** a change of it closes every window */ location: string;
}) {
  const stack = useModalStore((state) => state.stack);
  const top = topModalKey(stack);
  const seen = useRef(location);

  useEffect(() => {
    if (seen.current === location) return;
    seen.current = location;
    closeAllModals();
  }, [location]);

  return stack.map((entry) => (
    <Fragment key={entry.key}>
      {entry.render({ open: entry.open, isTop: entry.key === top })}
    </Fragment>
  ));
}
