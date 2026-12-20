export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  top: number;
  left: number;
}

export const CARD_MARGIN = 12;
const GAP = 14;
/** below this width the card takes the screen from edge to edge and only picks the top or the bottom */
export const NARROW = 640;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), Math.max(low, high));

/** beside the target when there is room, in the middle without a target */
export function placeCard(
  target: Box | null,
  card: Size,
  viewport: Size,
  insets: { top: number; bottom: number } = { top: 0, bottom: 0 },
): Point {
  const low = { top: insets.top + CARD_MARGIN, left: CARD_MARGIN };
  const high = {
    top: viewport.height - insets.bottom - CARD_MARGIN - card.height,
    left: viewport.width - CARD_MARGIN - card.width,
  };
  const within = (point: Point): Point => ({
    top: clamp(point.top, low.top, high.top),
    left: clamp(point.left, low.left, high.left),
  });
  const centre = (viewport.width - card.width) / 2;
  if (!target)
    return within({ top: (viewport.height - card.height) / 2, left: Math.round(centre) });

  const below = target.top + target.height + GAP;
  const above = target.top - GAP - card.height;
  if (viewport.width < NARROW) {
    const roomUnder = viewport.height - (target.top + target.height);
    const bottom = below <= high.top || (above < low.top && roomUnder >= target.top);
    return within({ top: bottom ? high.top : low.top, left: low.left });
  }

  const level = clamp(target.top, low.top, high.top);
  const middle = clamp(target.left + target.width / 2 - card.width / 2, low.left, high.left);
  const right = { top: level, left: target.left + target.width + GAP };
  const left = { top: level, left: target.left - GAP - card.width };
  const under = { top: below, left: middle };
  const over = { top: above, left: middle };
  // a row of a side column reads best with the card beside it, not over the rows around it
  const onRail = target.left + target.width / 2 < viewport.width / 4;
  const order = onRail ? [right, under, over, left] : [under, over, right, left];
  const fits = order.find(
    (point) =>
      point.top >= low.top &&
      point.top <= high.top &&
      point.left >= low.left &&
      point.left <= high.left,
  );
  return fits ?? within(high);
}
