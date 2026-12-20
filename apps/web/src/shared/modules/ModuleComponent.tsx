"use client";

import { ModuleFrame } from "./ModuleFrame";
import { ModulePending } from "./ModulePending";
import { LoadedComponent } from "./LoadedComponent";
import type { ModuleProps } from "./load-bundle.ts";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

export function ModuleComponent(props: {
  slug: string;
  bundleUrl: string;
  component: string;
  props?: ModuleProps;
  /** it fills the whole screen rather than a slot */
  screen?: boolean | undefined;
}) {
  // bundles need `window`, the server renders the skeleton
  const inBrowser = useInBrowser();
  if (!inBrowser) return <ModulePending screen={props.screen === true} />;
  return (
    <ModuleFrame slug={props.slug} screen={props.screen === true}>
      <LoadedComponent
        slug={props.slug}
        url={props.bundleUrl}
        name={props.component}
        props={props.props ?? {}}
      />
    </ModuleFrame>
  );
}
