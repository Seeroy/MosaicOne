import type { Icon } from "@phosphor-icons/react";

/** What a list of shares says while there is nothing in it */
export function EmptyShares({ icon: Mark, text }: { icon: Icon; text: string }) {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 py-8 text-center text-sm">
      <Mark weight="duotone" className="size-8" aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}
