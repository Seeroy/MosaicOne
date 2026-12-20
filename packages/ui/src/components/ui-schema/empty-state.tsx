import type { UiNode } from "@mosaic/renderer";
import { Tray } from "@phosphor-icons/react";
import { resolveIcon } from "../../lib/icons.ts";

export function EmptyState({ node }: { node: Extract<UiNode, { type: "empty" }> }) {
  const IconComponent = resolveIcon(node.icon, Tray);
  return (
    <div className="flex flex-col items-center gap-1.5 py-6 text-center">
      <IconComponent weight="duotone" className="text-meta size-8" aria-hidden="true" />
      <p className="text-[15px] font-medium">{node.title}</p>
      {node.text && <p className="text-muted-foreground max-w-xs text-sm">{node.text}</p>}
    </div>
  );
}
