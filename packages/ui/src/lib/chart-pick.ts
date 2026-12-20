export interface Span {
  left: number;
  right: number;
}

const centre = ({ left, right }: Span): number => (left + right) / 2;

const away = ({ left, right }: Span, x: number): number => Math.max(left - x, x - right, 0);

/** The mark of the vertical strip under `x`: the one around it, else the closest, nearer centres first */
export function nearestSpan(spans: readonly Span[], x: number): number | null {
  let best: { index: number; gap: number; off: number } | null = null;
  for (const [index, span] of spans.entries()) {
    const gap = away(span, x);
    const off = Math.abs(centre(span) - x);
    if (!best || gap < best.gap || (gap === best.gap && off < best.off)) best = { index, gap, off };
  }
  return best?.index ?? null;
}

/** Where arrows, Home and End take the readout, `null` for any other key */
export function stepMark(key: string, from: number | null, count: number): number | null {
  if (count === 0) return null;
  const last = count - 1;
  const start = from ?? last;
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return from === null ? last : Math.max(0, start - 1);
    case "ArrowRight":
    case "ArrowUp":
      return from === null ? last : Math.min(last, start + 1);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

export interface Box {
  left: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

const GAP = 8;
const EDGE = 8;

/** The bubble sits over its anchor, inside the chart when it fits and inside the window always */
export function bubblePlace(
  surface: Box,
  anchor: Box,
  bubble: { width: number; height: number },
  windowWidth: number,
): { left: number; top: number } {
  const wanted = anchor.left + anchor.width / 2 - bubble.width / 2;
  const inside =
    bubble.width <= surface.width
      ? Math.min(Math.max(wanted, surface.left), surface.left + surface.width - bubble.width)
      : wanted;
  const left = Math.max(EDGE, Math.min(inside, windowWidth - EDGE - bubble.width));
  const above = anchor.top - GAP - bubble.height;
  const top = above >= EDGE ? above : anchor.bottom + GAP;
  return { left: left - surface.left, top: top - surface.top };
}
