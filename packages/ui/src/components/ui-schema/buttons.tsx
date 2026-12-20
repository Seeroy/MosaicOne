import type { ButtonNode } from "@mosaic/renderer";
import { ActionButton } from "./action-button.tsx";

export function Buttons({
  buttons,
  compact = false,
}: {
  buttons: readonly ButtonNode[];
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {buttons.map((button, index) => (
        // oxlint-disable-next-line react/no-array-index-key
        <ActionButton key={index} node={button} compact={compact} />
      ))}
    </div>
  );
}
