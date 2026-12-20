import { createElement, type ReactElement, type ReactNode } from "react";
import { SlugContext } from "./slug.ts";

/** The host wraps every module component in this, so `useModuleApi()` knows whose routes to call */
export function ModuleApiProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}): ReactElement {
  return createElement(SlugContext.Provider, { value: slug }, children);
}
