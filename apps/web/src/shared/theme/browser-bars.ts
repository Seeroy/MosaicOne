const MARK = "data-hub-theme-color";

/** Any CSS colour as the hex every browser takes for its bars, the canvas does the reading */
function asHex(doc: Document, color: string): string | undefined {
  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const channels = context.getImageData(0, 0, 1, 1).data.subarray(0, 3);
  return `#${Array.from(channels, (value) => value.toString(16).padStart(2, "0")).join("")}`;
}

/** The first matching `theme-color` wins, so ours stands ahead of the pair that follows the system */
export function paintBrowserBars(doc: Document): void {
  const background = getComputedStyle(doc.documentElement).getPropertyValue("--bg").trim();
  const color = background && asHex(doc, background);
  if (!color) return;
  const meta =
    doc.head.querySelector<HTMLMetaElement>(`meta[${MARK}]`) ?? doc.createElement("meta");
  meta.setAttribute(MARK, "");
  meta.name = "theme-color";
  meta.content = color;
  if (doc.head.firstChild !== meta) doc.head.prepend(meta);
}
