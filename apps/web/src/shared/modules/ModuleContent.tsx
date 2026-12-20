"use client";

import type { ModuleFilling } from "./filling";
import { ModuleComponent } from "./ModuleComponent";
import type { ModuleProps } from "./load-bundle.ts";
import { ModuleView } from "./ModuleView";

/** A component takes the props as is, a view takes them as params */
export function ModuleContent({
  slug,
  filling,
  props = {},
  screen = false,
}: {
  slug: string;
  filling: ModuleFilling;
  props?: ModuleProps;
  screen?: boolean;
}) {
  switch (filling.kind) {
    case "component":
      return (
        <ModuleComponent
          slug={slug}
          bundleUrl={filling.bundleUrl}
          component={filling.component}
          props={props}
          screen={screen}
        />
      );
    case "view":
      return <ModuleView slug={slug} view={filling.view} params={props} screen={screen} />;
    default:
      return filling satisfies never;
  }
}
