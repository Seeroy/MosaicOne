import type { ReactNode } from "react";

/** The tile in the head of an `EditorDialog`, with the icon of what is being written */
export function EditorMark({ children }: { children: ReactNode }) {
  return (
    <span
      className="bg-accent-soft text-accent-text rounded-small grid size-8 place-items-center [&>svg]:size-4"
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
