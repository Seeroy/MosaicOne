import type { Action, ScreenNode, UiNode } from "@mosaic/renderer";
import type { ReactNode } from "react";

export interface ScreenParts {
  node: (node: UiNode) => ReactNode;
  nodes: (nodes: readonly UiNode[] | undefined) => ReactNode;
  buttons: (buttons: Extract<ScreenNode, { type: "page" }>["actions"]) => ReactNode;
  link: (label: string, to: string) => ReactNode;
  /** undefined when nothing can run actions here */
  press: ((action: Action) => void) | undefined;
  locale: string;
}
