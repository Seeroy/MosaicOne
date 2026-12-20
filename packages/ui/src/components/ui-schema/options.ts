import type { Action } from "@mosaic/renderer";
import { createContext } from "react";

export interface RenderOptions {
  /** a returned promise keeps the button busy until it settles */
  onAction?: (action: Action) => void | Promise<void>;
  /** opens a `link` inside the app; without it the link is a plain anchor */
  onNavigate?: (to: string) => void;
  /** words month and weekday names of the `calendar` node; Russian when left out */
  locale?: string;
}

export const OptionsContext = createContext<RenderOptions>({});
