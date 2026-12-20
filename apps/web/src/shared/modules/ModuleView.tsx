"use client";

import { ModuleFrame } from "./ModuleFrame";
import { ModulePending } from "./ModulePending";
import type { ModuleProps } from "./load-bundle.ts";
import { DrawnModuleView } from "./DrawnModuleView";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

/** Drawn from the UI schema, no bundle needed */
export function ModuleView({
  slug,
  view,
  params,
  screen = false,
}: {
  slug: string;
  view: string;
  params: ModuleProps;
  screen?: boolean;
}) {
  // loaded with the browser session, the server renders the skeleton
  const inBrowser = useInBrowser();
  if (!inBrowser) return <ModulePending screen={screen} />;
  return (
    <ModuleFrame slug={slug} screen={screen}>
      <DrawnModuleView slug={slug} view={view} params={params} screen={screen} />
    </ModuleFrame>
  );
}
