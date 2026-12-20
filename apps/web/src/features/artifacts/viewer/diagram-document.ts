import { sandboxDocument } from "../sandbox.ts";

export interface DiagramColors {
  dark: boolean;
  background: string;
  surface: string;
  node: string;
  text: string;
  line: string;
  accent: string;
}

/** what the frame tells the panel */
export const DIAGRAM_STATE = "mosaicDiagram";
/** what the panel tells the frame */
export const DIAGRAM_ZOOM = "mosaicZoom";

const FONT = "ui-sans-serif, system-ui, sans-serif";

const config = (colors: DiagramColors) => ({
  startOnLoad: false,
  securityLevel: "strict",
  suppressErrorRendering: true,
  theme: "base",
  // the newer look paints gradients and shadows of its own over the theme
  look: "classic",
  fontFamily: FONT,
  themeVariables: {
    darkMode: colors.dark,
    background: colors.background,
    primaryColor: colors.node,
    primaryTextColor: colors.text,
    primaryBorderColor: colors.accent,
    secondaryColor: colors.surface,
    tertiaryColor: colors.background,
    textColor: colors.text,
    lineColor: colors.line,
    edgeLabelBackground: colors.surface,
    fontFamily: FONT,
  },
});

// a value inside a script must not be able to close it
const literal = (value: unknown): string => JSON.stringify(value).replaceAll("<", "\\u003c");

const inScript = (code: string): string => code.replace(/<\/(script)/gi, "<\\/$1");

const RUNNER = `
const out = document.getElementById("diagram");
const tell = (state) => parent.postMessage({ ${DIAGRAM_STATE}: state }, "*");
let fitted = 0;
let zoom = 1;
const size = () => {
  const picture = out.querySelector("svg");
  if (!picture) return;
  if (!fitted) {
    const box = picture.viewBox.baseVal;
    fitted = Math.min(box && box.width ? box.width : out.clientWidth, out.clientWidth);
  }
  picture.style.maxWidth = "none";
  picture.style.width = fitted * zoom + "px";
  picture.style.height = "auto";
};
addEventListener("message", (event) => {
  if (event.source !== parent || typeof event.data?.${DIAGRAM_ZOOM} !== "number") return;
  zoom = event.data.${DIAGRAM_ZOOM};
  size();
});
addEventListener("resize", () => { fitted = 0; size(); });
(async () => {
  try {
    mermaid.initialize(CONFIG);
    const { svg } = await mermaid.render("drawing", SOURCE);
    out.innerHTML = svg;
    size();
    tell("drawn");
  } catch {
    tell("failed");
  }
})();
`;

/** Drawn wholly inside the sandbox, so a hole in Mermaid reaches neither the session nor the network (ADR-0016) */
export function diagramDocument(source: string, library: string, colors: DiagramColors): string {
  const style = `<style>html,body{margin:0;background:${colors.surface};color:${colors.text}}#diagram{box-sizing:border-box;width:100vw;padding:16px}#diagram svg{display:block;margin:0 auto}</style>`;
  const body = `${style}<body><div id="diagram"></div><script>${inScript(library)}</script><script>{const SOURCE=${literal(source)};const CONFIG=${literal(config(colors))};${RUNNER}}</script>`;
  return sandboxDocument(body, "html");
}
