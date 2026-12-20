import { cn } from "@mosaic/ui/lib/utils";

/** warm background of the Amber theme, carries no meaning; still and unfiltered, a moving blur of this size drops frames */
export function Aurora({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "aurora pointer-events-none fixed inset-0 -z-10 overflow-hidden",
        "before:absolute before:-inset-[20%] before:opacity-(--aurora-opacity)",
        "before:bg-[radial-gradient(40%_44%_at_22%_8%,var(--aurora-1),transparent_72%),radial-gradient(36%_42%_at_88%_14%,var(--aurora-2),transparent_72%),radial-gradient(46%_48%_at_62%_96%,var(--aurora-3),transparent_72%)]",
        "before:content-['']",
        className,
      )}
    />
  );
}
