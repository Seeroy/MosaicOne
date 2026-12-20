"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { keepPackageStyles } from "./package-styles";

/** Watches the registry the screens already load, it asks for nothing itself */
export function PackageStylesCleanup() {
  const { data } = useQuery({ ...listModuleRegistryOptions(), enabled: false });
  useEffect(() => {
    if (!data) return;
    keepPackageStyles(new Set(data.modules.flatMap((module) => module.bundleUrl ?? [])));
  }, [data]);
  return null;
}
