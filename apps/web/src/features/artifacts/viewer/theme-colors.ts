import type { DiagramColors } from "./diagram-document.ts";

/** Mermaid reads only hex and rgb, the tokens are oklch, so a canvas translates them */
function translator(): (value: string, under: string) => string {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return (value, under) => {
    if (!context) return "#888888";
    for (const colour of [under, value]) {
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
    }
    const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
    return `#${[red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  };
}

/** The colours of the theme the owner sees right now */
export function diagramColors(): DiagramColors {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string): string => style.getPropertyValue(name).trim();
  const opaque = translator();
  const bg = token("--bg");
  const surface = token("--surface-solid");
  return {
    dark: style.colorScheme.includes("dark"),
    background: opaque(bg, bg),
    surface: opaque(surface, bg),
    node: opaque(token("--surface-warm"), surface),
    text: opaque(token("--fg"), surface),
    line: opaque(token("--muted"), surface),
    accent: opaque(token("--accent"), surface),
  };
}
