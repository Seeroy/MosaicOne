const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const;

export const MIN_ZOOM = STEPS[0];
export const MAX_ZOOM = 4;

/** the next step of the buttons; 1 is the size that fits the window */
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const next =
    direction === 1 ? STEPS.find((step) => step > zoom) : STEPS.findLast((step) => step < zoom);
  return next ?? zoom;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** how a picture sits in its window: its scale and the shift of its centre */
export interface PanZoom extends Point {
  scale: number;
}

export const FITTED: PanZoom = { scale: 1, x: 0, y: 0 };
export const MAX_SCALE = 8;

const within = (value: number, limit: number): number => Math.min(limit, Math.max(-limit, value));

/** a picture cannot be dragged away: its edge stops at the edge of the window */
export function keepInside(view: PanZoom, picture: Size, window: Size): PanZoom {
  const limit = (side: keyof Size): number =>
    Math.max(0, (picture[side] * view.scale - window[side]) / 2);
  return {
    scale: view.scale,
    x: within(view.x, limit("width")),
    y: within(view.y, limit("height")),
  };
}

/** scales around `at`, counted from the centre of the window, so the spot under a finger stays there */
export function zoomAt(view: PanZoom, factor: number, at: Point): PanZoom {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * factor));
  if (scale === 1) return FITTED;
  const ratio = scale / view.scale;
  return { scale, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio };
}
