export const SWIPE_DISTANCE = 96;
const FLICK_DISTANCE = 32;
const FLICK_SPEED = 600;

/** Which side a released row asks for: pulled far enough, or flicked */
export function swipeSide(offset: number, speed: number): "start" | "end" | null {
  const flicked = Math.abs(offset) >= FLICK_DISTANCE && offset * speed > 0;
  if (Math.abs(offset) < SWIPE_DISTANCE && !(flicked && Math.abs(speed) >= FLICK_SPEED))
    return null;
  // dragged to the right, the action at the start of the row comes out
  return offset > 0 ? "start" : "end";
}
