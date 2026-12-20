const OPEN = "mosaic:palette";

/** For phones without a keyboard */
export const openPalette = (): void => {
  window.dispatchEvent(new Event(OPEN));
};

export const onPaletteRequest = (open: () => void): (() => void) => {
  window.addEventListener(OPEN, open);
  return () => window.removeEventListener(OPEN, open);
};
