import { createElement, type ReactElement, type ReactNode } from "react";
import { HostContext } from "./host-context.ts";
import type { ModuleHost } from "./host-types.ts";

export function ModuleHostProvider({
  host,
  children,
}: {
  host: ModuleHost;
  children: ReactNode;
}): ReactElement {
  return createElement(HostContext.Provider, { value: host }, children);
}
