import { Button } from "@mosaic/ui/components/ui/button";
import { LinkSimple } from "@phosphor-icons/react";
import { type ReactNode, useId } from "react";

/** The "Linked" block of a record card: its heading, the way to add and the records under them */
export function RelatedSection({
  title,
  count,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  /** how many are linked, once known */
  count?: number | undefined;
  addLabel: string;
  /** absent while there is nothing to add to */
  onAdd?: (() => void) | undefined;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <section
      aria-labelledby={heading}
      className="border-border flex shrink-0 flex-col gap-1 border-t pt-3"
    >
      <div className="flex min-h-8 items-center gap-2">
        <h3 id={heading} className="text-muted-foreground font-mono text-xs">
          {title}
        </h3>
        {count !== undefined && count > 0 && (
          <span className="text-meta font-mono text-xs">{count}</span>
        )}
        {onAdd && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onAdd}>
            <LinkSimple weight="duotone" />
            {addLabel}
          </Button>
        )}
      </div>
      {children}
    </section>
  );
}
