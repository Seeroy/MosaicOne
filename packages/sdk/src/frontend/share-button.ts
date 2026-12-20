import { createElement, type ReactNode } from "react";
import { useHost } from "./host-context.ts";
import type { ShareButtonProps } from "./host-types.ts";

/** Opens the window of who may read a thing of the module: the core draws it and keeps the grants (ADR-0079) */
export function ShareButton(props: ShareButtonProps): ReactNode {
  return createElement(useHost().Share, props);
}
