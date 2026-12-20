import type { ReactNode } from "react";

/** two fields of a group side by side, with a rule between them */
export function FieldPair({ children }: { children: ReactNode }) {
  return <div className="divide-border grid grid-cols-2 divide-x">{children}</div>;
}
