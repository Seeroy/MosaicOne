"use client";

import type { ModuleRegistryEntry } from "@mosaic/api-client";
import { notFound, usePathname, useSearchParams } from "next/navigation";
import { fillingOf } from "./filling";
import { matchScreen } from "./match-screen";
import { ModuleContent } from "./ModuleContent";

/** Matched in the browser, so it survives path changes */
export function ModuleScreen({
  slug,
  screens,
  bundleUrl,
}: {
  slug: string;
  screens: ModuleRegistryEntry["screens"];
  bundleUrl: string | undefined;
}) {
  // path below `/m/<slug>`
  const segments = usePathname().split("/").filter(Boolean).slice(2);
  const search = useSearchParams();
  const found = matchScreen(screens, segments);
  const filling = found && fillingOf(found.screen, bundleUrl);
  if (!found || !filling) notFound();
  const query: Record<string, string> = {};
  // a repeated key takes the first value
  for (const [key, value] of search.entries()) query[key] ??= value;
  // components get them apart, a view gets one params object where the path wins
  const props =
    filling.kind === "view"
      ? { ...query, ...found.params }
      : { path: found.screen.path, params: found.params, query };
  return (
    <div data-tour="module-screen" className="h-full min-h-0">
      {/* the key ignores the id, so a list keeps its state while an item is open */}
      <ModuleContent
        key={filling.kind === "component" ? filling.component : filling.view}
        slug={slug}
        filling={filling}
        props={props}
        screen
      />
    </div>
  );
}
