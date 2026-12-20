"use client";

import { useColorScheme } from "@mosaic/ui/lib/useColorScheme";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { paintBrowserBars } from "./browser-bars.ts";

/** Keeps the bars of the browser in the background of the look on screen; `revision` names a theme that came with the page */
export function BrowserThemeColor({ revision }: { revision?: string }) {
  const scheme = useColorScheme();
  const pathname = usePathname();
  useEffect(() => paintBrowserBars(document), [scheme, pathname, revision]);
  return null;
}
