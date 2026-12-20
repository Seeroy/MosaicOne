/** Scrolling by itself while something is dragged near the top or the bottom of what scrolls */

const EDGE_PX = 96;
const MAX_PX_PER_SECOND = 900;
// a frame after a long pause must not jump
const MAX_FRAME_MS = 50;

/** Pixels a second: negative near the top, positive near the bottom, faster the deeper into the edge */
export function edgeSpeed(y: number, top: number, bottom: number): number {
  const edge = Math.min(EDGE_PX, (bottom - top) / 4);
  if (edge <= 0) return 0;
  const depth = (inside: number): number => Math.min(1, Math.max(0, inside / edge));
  return (depth(y - (bottom - edge)) - depth(top + edge - y)) * MAX_PX_PER_SECOND;
}

function scrollerOf(element: Element): Element | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight)
      return node;
  }
  return null;
}

// the part of the scroller that is on screen, or the screen itself when the page scrolls
function boundsOf(scroller: Element | null): { top: number; bottom: number } {
  if (!scroller) return { top: 0, bottom: window.innerHeight };
  const rect = scroller.getBoundingClientRect();
  // a bar floating over the end of the scroller says how much it covers with the scroll padding
  const covered = Number.parseFloat(getComputedStyle(scroller).scrollPaddingBottom) || 0;
  return {
    top: Math.max(0, rect.top),
    bottom: Math.min(window.innerHeight, rect.bottom - covered),
  };
}

export interface AutoScroller {
  /** the pointer that drags `element` is now at this height of the viewport */
  point(element: Element, clientY: number): void;
  stop(): void;
}

export function createAutoScroller(): AutoScroller {
  let frame: number | null = null;
  let scroller: Element | null = null;
  let y = 0;
  let before = 0;

  const stop = (): void => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };

  const step = (now: number): void => {
    const { top, bottom } = boundsOf(scroller);
    const by = (edgeSpeed(y, top, bottom) * Math.min(now - before, MAX_FRAME_MS)) / 1000;
    before = now;
    if (by !== 0) (scroller ?? window).scrollBy({ top: by, behavior: "instant" });
    frame = requestAnimationFrame(step);
  };

  return {
    point(element, clientY) {
      y = clientY;
      if (frame !== null) return;
      scroller = scrollerOf(element);
      before = performance.now();
      window.addEventListener("pointerup", stop);
      window.addEventListener("pointercancel", stop);
      frame = requestAnimationFrame(step);
    },
    stop,
  };
}
