/** No `allow-same-origin`, so the page cannot reach app cookies, storage or API (ADR-0016) */
export const SANDBOX_ATTRIBUTES = "allow-scripts";

/** Blocks all loading; navigation is held by `frame-src 'none'` of the app (ADR-0055) */
export const SANDBOX_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "base-uri 'none'",
  "form-action 'none'",
  "webrtc 'block'",
].join("; ");

/** App tokens passed to the page as `var(--mosaic-...)` */
const THEME_VARIABLES = {
  bg: "--bg",
  surface: "--surface-solid",
  "surface-warm": "--surface-warm",
  fg: "--fg",
  muted: "--muted",
  border: "--border",
  accent: "--accent",
  "accent-on": "--accent-on",
  "accent-text": "--accent-text",
  success: "--success",
  warn: "--warn",
  danger: "--danger",
  radius: "--r-card",
  shadow: "--elev-card",
} as const;

// the value goes into a stylesheet, so only safe characters pass
const SAFE_VALUE = /^[#\w\s(),.%-]+$/;

/** Empty outside the browser */
export function themeVariables(): string {
  if (typeof window === "undefined") return "";
  const style = getComputedStyle(document.documentElement);
  const lines = Object.entries(THEME_VARIABLES).flatMap(([name, token]) => {
    const value = style.getPropertyValue(token).trim();
    return value !== "" && SAFE_VALUE.test(value) ? [`--mosaic-${name}:${value}`] : [];
  });
  return lines.length === 0 ? "" : `<style>:root{${lines.join(";")}}</style>`;
}

/** CSP goes first so nothing runs before it, DNS prefetch is off as one more way out */
export function sandboxDocument(
  source: string,
  kind: "html" | "svg",
  theme = "",
  script = "",
): string {
  const guard = `<!doctype html><base target="_blank"><meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}"><meta http-equiv="x-dns-prefetch-control" content="off">${theme}${script}`;
  return kind === "svg"
    ? `${guard}<body style="margin:0;display:grid;place-items:center;min-height:100vh">${source}</body>`
    : `${guard}${source}`;
}
