import { useMemo } from "react";
import { FocusCard } from "./FocusCard.tsx";
import { strings } from "./strings.ts";

/** The slot `home.side`: the focus timer beside the hero of the main screen */
export function HomeFocus() {
  const t = useMemo(() => strings(), []);
  return <FocusCard t={t} hero />;
}
