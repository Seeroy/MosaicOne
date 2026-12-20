import { addTransitionType } from "react";

/** Forward slides one way and back the other; anything else is not animated */
export const DIRECTED = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

/** Refreshes of the same screen are not animated, or the whole page blinks */
export const PAGE_CHANGE = { ...DIRECTED, page: "page-fade" };

/** What a link of the menus passes as `transitionTypes` */
export const PAGE_LINK = ["page"];

export function markDirection(forward: boolean): void {
  addTransitionType(forward ? "nav-forward" : "nav-back");
}
