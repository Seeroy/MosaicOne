import { PACKAGE_ATTRIBUTE, PackageScope } from "@mosaic/ui/lib/package-scope";
import type { ReactNode } from "react";

/** What a module package draws goes inside, so its styles reach it and nothing around it */
export function PackageArea({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <PackageScope value={slug}>
      <div {...{ [PACKAGE_ATTRIBUTE]: slug }} className="contents">
        {children}
      </div>
    </PackageScope>
  );
}
