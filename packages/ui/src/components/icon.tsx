import { resolveIcon } from "@mosaic/ui/lib/icons";
import { cn } from "@mosaic/ui/lib/utils";

/** modules get icons by name, so the whole icon library is never handed to them, decorative only */
export function Icon({ name, className }: { name: string; className?: string }) {
  const Glyph = resolveIcon(name);
  return <Glyph weight="duotone" className={cn("size-4 shrink-0", className)} aria-hidden="true" />;
}
