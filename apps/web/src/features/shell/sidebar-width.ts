export const SIDEBAR_KEY = "mosaic.nav.width";
const SIDEBAR_VARIABLE = "--sidebar-width";
export const SIDEBAR_DEFAULT = 248;
// the wordmark of the logo still fits at the narrowest
export const SIDEBAR_MIN = 220;
export const SIDEBAR_MAX = 360;
// the grid of the shell repeats this share in its class
const VIEWPORT_SHARE = 0.28;
const STEP = 8;
const LEAP = 32;

/** The widest the column gets in a window of this width */
export const sidebarMax = (viewport: number): number =>
  Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_DEFAULT, Math.floor(viewport * VIEWPORT_SHARE)));

export const clampSidebar = (width: number, max: number): number =>
  Math.round(Math.min(max, Math.max(SIDEBAR_MIN, width)));

export function parseSidebarWidth(stored: string | null): number {
  const width = Number(stored || SIDEBAR_DEFAULT);
  return Number.isFinite(width) ? clampSidebar(width, SIDEBAR_MAX) : SIDEBAR_DEFAULT;
}

/** The width a key of the separator asks for, null for any other key */
export function sidebarWidthForKey(
  key: string,
  leap: boolean,
  width: number,
  max: number,
): number | null {
  const step = leap ? LEAP : STEP;
  if (key === "ArrowLeft") return clampSidebar(width - step, max);
  if (key === "ArrowRight") return clampSidebar(width + step, max);
  if (key === "Home") return SIDEBAR_MIN;
  if (key === "End") return max;
  if (key === "Enter") return SIDEBAR_DEFAULT;
  return null;
}

export function paintSidebarWidth(width: number): void {
  document.documentElement.style.setProperty(SIDEBAR_VARIABLE, `${width}px`);
}

// runs while the page is parsed, so the first paint already has the chosen width
export const SIDEBAR_WIDTH_SCRIPT = `try{var w=Number(localStorage.getItem("${SIDEBAR_KEY}"));if(w>=${SIDEBAR_MIN}&&w<=${SIDEBAR_MAX})document.documentElement.style.setProperty("${SIDEBAR_VARIABLE}",w+"px")}catch(e){}`;
