"use client";

import { nearestSpan, stepMark } from "@mosaic/ui/lib/chart-pick";
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

/** `column` takes the closest mark across the chart, `mark` only the one under the pointer */
export type ChartPick = "column" | "mark";

/** `surface` arrows walk the chart, `marks` every mark is a control of its own, `passive` the chart lies in a link */
export type ChartKeys = "surface" | "marks" | "passive";

// how far a finger may wander and still be tapping
const SLOP = 8;

const keyOf = (element: Element | null | undefined): string | null =>
  element?.getAttribute("data-mark") ?? null;

function markAt(surface: HTMLElement, pick: ChartPick, x: number, y: number): string | null {
  if (pick === "mark") {
    const found = document.elementFromPoint(x, y)?.closest("[data-mark]");
    return found && surface.contains(found) ? keyOf(found) : null;
  }
  const marks = [...surface.querySelectorAll("[data-mark]")];
  const index = nearestSpan(
    marks.map((mark) => mark.getBoundingClientRect()),
    x,
  );
  return index === null ? null : keyOf(marks[index]);
}

interface Touch {
  x: number;
  y: number;
  scrubbing: boolean;
  moved: boolean;
}

export function useChartPointer({
  surface,
  pick,
  keys,
  scrub,
  order,
}: {
  surface: RefObject<HTMLElement | null>;
  pick: ChartPick;
  keys: ChartKeys;
  scrub: boolean;
  order: readonly string[];
}) {
  const [active, setActive] = useState<string | null>(null);
  // a value tapped stays until the owner taps elsewhere
  const [pinned, setPinned] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const touch = useRef<Touch | null>(null);
  const swallow = useRef(false);

  const show = (key: string | null, how: "mouse" | "touch" | "keys"): void => {
    setActive(key);
    setPinned(how === "touch" && key !== null);
    setSpoken(how === "keys");
  };
  const clear = (): void => show(null, "mouse");

  useEffect(() => {
    if (!pinned) return;
    const outside = (event: Event): void => {
      if (event.target instanceof Node && surface.current?.contains(event.target)) return;
      setActive(null);
      setPinned(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [pinned, surface]);

  const at = (event: PointerEvent): string | null =>
    surface.current ? markAt(surface.current, pick, event.clientX, event.clientY) : null;

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      swallow.current = false;
      if (event.pointerType !== "touch") return;
      touch.current = { x: event.clientX, y: event.clientY, scrubbing: false, moved: false };
    },
    onPointerMove: (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        const key = at(event);
        if (key !== active) show(key, "mouse");
        return;
      }
      const finger = touch.current;
      if (!finger) return;
      const across = Math.abs(event.clientX - finger.x);
      const along = Math.abs(event.clientY - finger.y);
      if (across > SLOP || along > SLOP) finger.moved = true;
      if (scrub && across > SLOP && across > along) finger.scrubbing = true;
      if (finger.scrubbing) show(at(event), "touch");
    },
    onPointerUp: (event: PointerEvent) => {
      const finger = touch.current;
      touch.current = null;
      if (!finger) return;
      // the end of a drag over a chart inside a link must not open it
      swallow.current = keys === "passive" && finger.scrubbing;
      if (finger.scrubbing || (!finger.moved && keys !== "passive")) show(at(event), "touch");
    },
    onPointerCancel: () => {
      touch.current = null;
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType !== "touch") clear();
    },
    onClickCapture: (event: MouseEvent) => {
      if (!swallow.current) return;
      swallow.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onFocus: (event: FocusEvent) => {
      if (!event.target.matches(":focus-visible")) return;
      if (keys === "surface") show(active ?? order.at(-1) ?? null, "keys");
      else show(keyOf(event.target.closest("[data-mark]")), "keys");
    },
    onBlur: (event: FocusEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget)) clear();
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Escape" && active !== null) {
        event.stopPropagation();
        clear();
        return;
      }
      if (keys !== "surface") return;
      const from = active === null ? null : order.indexOf(active);
      const next = stepMark(event.key, from, order.length);
      if (next === null) return;
      event.preventDefault();
      event.stopPropagation();
      show(order[next] ?? null, "keys");
    },
    onScrollCapture: clear,
  };

  return { active, spoken, handlers };
}
