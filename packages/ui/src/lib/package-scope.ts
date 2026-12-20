import { createContext, useContext } from "react";

/** the attribute the styles of a module package are written for (ADR-0068) */
export const PACKAGE_ATTRIBUTE = "data-mosaic-package";

/** the slug of the package whose screens are being drawn, `null` in the hub's own */
export const PackageScope = createContext<string | null>(null);

/** spread on every portal a package can reach: what leaves its screen keeps its styles */
export function usePackageScope(): { [PACKAGE_ATTRIBUTE]?: string } {
  const slug = useContext(PackageScope);
  return slug === null ? {} : { [PACKAGE_ATTRIBUTE]: slug };
}
