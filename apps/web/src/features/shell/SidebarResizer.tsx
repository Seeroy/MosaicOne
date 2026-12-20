"use client";

import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { setSidebarWidth, useSidebarWidth } from "./shell-choices.ts";
import {
  clampSidebar,
  paintSidebarWidth,
  SIDEBAR_DEFAULT,
  SIDEBAR_MAX,
  SIDEBAR_MIN,
  sidebarMax,
  sidebarWidthForKey,
} from "./sidebar-width.ts";

interface Drag {
  from: number;
  start: number;
  width: number;
  max: number;
  frame: number;
}

const onResize = (listener: () => void): (() => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

/** The right edge of the open sidebar */
export function SidebarResizer() {
  const t = useTranslations("nav.width");
  const chosen = useSidebarWidth();
  const max = useSyncExternalStore(
    onResize,
    () => sidebarMax(window.innerWidth),
    () => SIDEBAR_MAX,
  );
  const drag = useRef<Drag | null>(null);

  const finish = (): void => {
    const held = drag.current;
    if (!held) return;
    drag.current = null;
    cancelAnimationFrame(held.frame);
    // a plain click keeps a width that only the window has capped
    if (held.width !== held.start) setSidebarWidth(held.width);
  };
  // `[` may take the separator away in the middle of a drag
  const latest = useRef(finish);
  latest.current = finish;
  useEffect(() => () => latest.current(), []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) return;
    // no text gets selected while the pointer travels over the screen
    event.preventDefault();
    const handle = event.currentTarget;
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    const start = clampSidebar(chosen, max);
    drag.current = { from: event.clientX, start, width: start, max, frame: 0 };
  };
  // written straight to the page: a render per pixel would drag the whole sidebar along
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const held = drag.current;
    if (!held) return;
    const handle = event.currentTarget;
    held.width = clampSidebar(held.start + event.clientX - held.from, held.max);
    cancelAnimationFrame(held.frame);
    held.frame = requestAnimationFrame(() => {
      paintSidebarWidth(held.width);
      handle.setAttribute("aria-valuenow", String(held.width));
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = sidebarWidthForKey(event.key, event.shiftKey, clampSidebar(chosen, max), max);
    if (next === null) return;
    event.preventDefault();
    setSidebarWidth(next);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t("label")}
      aria-valuemin={SIDEBAR_MIN}
      aria-valuemax={max}
      aria-valuenow={clampSidebar(chosen, max)}
      title={t("hint")}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onLostPointerCapture={finish}
      onDoubleClick={() => setSidebarWidth(SIDEBAR_DEFAULT)}
      onKeyDown={onKeyDown}
      className="after:bg-primary absolute inset-y-0 -right-1 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-[3px] after:w-0.5 after:opacity-0 after:transition-opacity hover:after:opacity-60 hover:after:delay-150 focus-visible:after:opacity-100 active:after:opacity-100 active:after:delay-0 motion-reduce:after:transition-none"
    />
  );
}
