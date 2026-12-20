"use client";

import type { UiNode } from "@mosaic/renderer";
import { useAction, useLocale, useNavigate } from "@mosaic/sdk/frontend";
import { PinnedSurface } from "./PinnedSurface";

/** Buttons run under the write policy, as on module screens */
export function ModulePinnedView({ title, node }: { title: string; node: UiNode }) {
  const locale = useLocale();
  const navigate = useNavigate();
  const action = useAction();
  return (
    <PinnedSurface
      title={title}
      node={node}
      locale={locale}
      onNavigate={navigate}
      onAction={async (next) => {
        await action.run(next);
      }}
    />
  );
}
