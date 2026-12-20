"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { useHaptic } from "@/shared/telegram/useMiniApp";
import type { GridItem } from "./calendar-items";
import {
  type Drag,
  DRAG_SLOP_PX,
  type DragKind,
  type GridPoint,
  LONG_PRESS_MS,
  swipeOf,
} from "./gestures";

/** A cell has `data-day`, an hour column also has its top minute and hour height */
function pointAt(x: number, y: number): GridPoint | null {
  const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]");
  const date = cell?.dataset["day"];
  if (!cell || !date) return null;
  const from = cell.dataset["from"];
  const hour = Number(cell.dataset["hour"]);
  if (from === undefined || !(hour > 0)) return { date, minute: null };
  const minute = Number(from) + ((y - cell.getBoundingClientRect().top) / hour) * 60;
  return { date, minute };
}

const swallow = (event: Event): void => {
  event.stopPropagation();
  event.preventDefault();
};
const mute = (event: Event): void => event.preventDefault();

/** Swallows the click the browser sends after a drag */
function swallowClick(): void {
  window.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 50);
}

/** A mouse drags at once, a finger after a long press so scroll and swipe still work, Escape cancels */
export function useGridDrag(onDrop: (drag: Drag) => void) {
  const haptic = useHaptic();
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => stop.current?.(), []);

  const begin = (event: ReactPointerEvent, kind: DragKind, item: GridItem | null): void => {
    if (event.button !== 0 || !event.isPrimary) {
      stop.current?.();
      return;
    }
    const from = pointAt(event.clientX, event.clientY);
    if (!from) return;
    stop.current?.();
    const touch = event.pointerType === "touch";
    const origin = { x: event.clientX, y: event.clientY };
    const pointer = event.pointerId;
    let current: Drag = { kind, item, from, to: from };
    let active = false;

    const activate = (): void => {
      active = true;
      setDrag(current);
    };
    // a resize handle needs no long press
    const timer =
      touch && kind !== "resize"
        ? setTimeout(() => {
            activate();
            haptic("medium");
          }, LONG_PRESS_MS)
        : null;

    const finish = (): void => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("pointerdown", second);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("touchmove", hold);
      window.removeEventListener("contextmenu", mute);
      stop.current = null;
      setDrag(null);
    };
    const move = (next: PointerEvent): void => {
      if (next.pointerId !== pointer) return;
      const far = Math.hypot(next.clientX - origin.x, next.clientY - origin.y) > DRAG_SLOP_PX;
      if (!active) {
        if (!far) return;
        if (timer) {
          finish();
          return;
        }
        activate();
      }
      const to = pointAt(next.clientX, next.clientY);
      if (!to) return;
      // a new event stays on the grid it was started on
      if (kind === "create" && (to.minute === null) !== (from.minute === null)) return;
      current = { ...current, to };
      setDrag(current);
    };
    const up = (next: PointerEvent): void => {
      if (next.pointerId !== pointer) return;
      const done = active ? current : null;
      finish();
      if (!done) return;
      swallowClick();
      drop.current(done);
    };
    // a second finger means a pinch, not a drag
    const second = (next: PointerEvent): void => {
      if (next.pointerId !== pointer) finish();
    };
    const key = (next: KeyboardEvent): void => {
      if (next.key !== "Escape") return;
      next.preventDefault();
      finish();
    };
    // stop the page from scrolling during a touch drag
    const hold = (next: TouchEvent): void => {
      if (active && next.cancelable) next.preventDefault();
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("pointerdown", second);
    window.addEventListener("keydown", key, true);
    window.addEventListener("touchmove", hold, { passive: false });
    if (touch) window.addEventListener("contextmenu", mute);
    stop.current = finish;
  };

  return { drag, begin };
}

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useSwipe(
  ref: RefObject<HTMLElement | null>,
  onSwipe: (direction: 1 | -1) => void,
  enabled: boolean,
): void {
  const swipe = useRef(onSwipe);
  swipe.current = onSwipe;
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let start: { id: number; x: number; y: number; at: number } | null = null;
    let fingers = 0;
    const rest = (): void => {
      element.style.transform = "";
    };
    const down = (event: PointerEvent): void => {
      if (event.pointerType !== "touch") return;
      fingers += 1;
      start =
        fingers === 1
          ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp }
          : null;
      if (!start) rest();
    };
    const move = (event: PointerEvent): void => {
      if (!start || event.pointerId !== start.id || reducedMotion()) return;
      const dx = event.clientX - start.x;
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.5)
        element.style.transform = `translateX(${dx * 0.35}px)`;
    };
    const end = (event: PointerEvent): void => {
      if (event.pointerType !== "touch") return;
      fingers = Math.max(0, fingers - 1);
      const from = start;
      if (!from || event.pointerId !== from.id) return;
      start = null;
      rest();
      if (event.type === "pointercancel") return;
      const direction = swipeOf(
        event.clientX - from.x,
        event.clientY - from.y,
        event.timeStamp - from.at,
      );
      if (direction) {
        event.preventDefault();
        swipe.current(direction);
      }
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      rest();
    };
  }, [ref, enabled]);
}

/** Pinch with two fingers or Ctrl+wheel, which a trackpad pinch sends */
export function usePinch(
  ref: RefObject<HTMLElement | null>,
  onPinch: (factor: number) => void,
): void {
  const pinch = useRef(onPinch);
  pinch.current = onPinch;
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fingers = new Map<number, { x: number; y: number }>();
    let spread = 0;
    const distance = (): number => {
      const [a, b] = [...fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (event: PointerEvent): void => {
      if (event.pointerType !== "touch") return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      spread = distance();
    };
    const move = (event: PointerEvent): void => {
      if (!fingers.has(event.pointerId)) return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const next = distance();
      // ignore small jitter of two resting fingers
      if (spread > 0 && next > 0 && Math.abs(next - spread) > 4) {
        pinch.current(next / spread);
        spread = next;
      }
    };
    const end = (event: PointerEvent): void => {
      fingers.delete(event.pointerId);
      spread = distance();
    };
    const wheel = (event: WheelEvent): void => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      pinch.current(Math.exp(-Math.max(-50, Math.min(50, event.deltaY)) / 200));
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      element.removeEventListener("wheel", wheel);
    };
  }, [ref]);
}
