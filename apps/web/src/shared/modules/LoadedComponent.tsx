"use client";

import { PackageArea } from "@mosaic/ui/components/package-area";
import { useMemo, use, useInsertionEffect } from "react";
import { type ModuleProps, loadBundle } from "./load-bundle.ts";
import { applyPackageStyles } from "./package-styles";

export function LoadedComponent({
  slug,
  url,
  name,
  props,
}: {
  slug: string;
  url: string;
  name: string;
  props: ModuleProps;
}) {
  const promise = useMemo(() => loadBundle(url), [url]);
  const { components, styles } = use(promise);
  // before the first layout of the screen, so it never shows unstyled
  useInsertionEffect(() => applyPackageStyles(slug, url, styles), [slug, url, styles]);
  const Target = components[name];
  if (!Target) throw new Error(`Bundle has no component ${name}`);
  return (
    <PackageArea slug={slug}>
      <Target {...props} />
    </PackageArea>
  );
}
