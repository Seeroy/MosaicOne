"use client";

import { ModuleApiProvider } from "@mosaic/sdk/frontend";
import { type ReactNode, Suspense } from "react";
import { WebModuleHost } from "./WebModuleHost";
import { ModuleBoundary } from "./ModuleBoundary";
import { ModulePending } from "./ModulePending";
import { ModuleFailed } from "./ModuleFailed";

export function ModuleFrame({
  slug,
  screen = false,
  children,
}: {
  slug: string;
  screen?: boolean;
  children: ReactNode;
}) {
  const pending = <ModulePending screen={screen} />;
  return (
    <ModuleBoundary fallback={<ModuleFailed slug={slug} />}>
      <Suspense fallback={pending}>
        <ModuleApiProvider slug={slug}>
          <WebModuleHost slug={slug}>
            {/* a suspending component must not unmount the host and its open card */}
            <Suspense fallback={pending}>{children}</Suspense>
          </WebModuleHost>
        </ModuleApiProvider>
      </Suspense>
    </ModuleBoundary>
  );
}
