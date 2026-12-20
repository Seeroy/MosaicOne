import { createElement, type ReactNode } from "react";
import { useHost } from "./host-context.ts";
import type { RelatedRecordsProps } from "./host-types.ts";

/** The "Linked" block of a record card: the core draws it and keeps the links (ADR-0070) */
export function RelatedRecords(props: RelatedRecordsProps): ReactNode {
  return createElement(useHost().Related, props);
}
