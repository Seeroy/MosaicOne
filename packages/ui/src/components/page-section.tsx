import type { ReactNode } from "react";
import { useId } from "react";

/** A titled part of a screen under its `PageHeader`: `actions` stand right of the title, `hint` goes under it */
export function PageSection({
  id,
  title,
  hint,
  actions,
  children,
}: {
  /** what the settings search scrolls to */
  id?: string;
  title: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  const heading = (
    <h2 id={titleId} className="text-lg font-semibold">
      {title}
    </h2>
  );
  return (
    <section
      {...(id !== undefined && { id })}
      aria-labelledby={titleId}
      className="flex flex-col gap-3"
    >
      {actions !== undefined ? (
        <div className="flex items-center justify-between gap-3">
          {heading}
          {actions}
        </div>
      ) : hint !== undefined ? (
        <div className="flex flex-col gap-1">
          {heading}
          <p className="text-muted-foreground text-[13px]">{hint}</p>
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}
