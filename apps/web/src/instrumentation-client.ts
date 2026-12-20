import { navigationStarted } from "@/shared/navigation/progress.ts";

export function onRouterTransitionStart(url: string): void {
  navigationStarted(url);
}
