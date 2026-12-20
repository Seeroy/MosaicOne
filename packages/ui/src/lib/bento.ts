/** `w` in columns, `h` in row units; zero means as tall as the content */
export interface BentoSize {
  w: number;
  h: number;
}

export const BENTO_MAX_HEIGHT = 4;
/** the height of one row unit in rem, the classes of a tile are written for it */
export const BENTO_UNIT_REM = 7.5;

const clamp = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));

/** The order with the dragged tile in the place of the one it is over, the others giving way */
export function moveOnto(ids: readonly string[], dragged: string, target: string): string[] {
  const from = ids.indexOf(dragged);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return [...ids];
  const rest = ids.filter((id) => id !== dragged);
  return [...rest.slice(0, to), dragged, ...rest.slice(to)];
}

/** a tile sized to its content stays so until the corner moves a good part of a row */
export function sizeAfterPull(pull: {
  start: BentoSize;
  /** the tile as drawn when the pull began, px */
  width: number;
  height: number;
  dx: number;
  dy: number;
  /** one column, one row unit and the gap between tiles, px */
  column: number;
  unit: number;
  gap: number;
  /** columns of the layout, and how many layout columns one column on screen stands for */
  columns: number;
  scale: number;
}): BentoSize {
  const { start, width, height, dx, dy, column, unit, gap, columns, scale } = pull;
  const across = Math.round((width + dx + gap) / (column + gap));
  const down = Math.round((height + dy + gap) / (unit + gap));
  return {
    w: Math.abs(dx) < column / 3 ? start.w : clamp(across * scale, 1, columns),
    h: Math.abs(dy) < unit / 3 ? start.h : clamp(down, 1, BENTO_MAX_HEIGHT),
  };
}
