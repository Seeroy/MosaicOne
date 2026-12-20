import { Button } from "@mosaic/ui/components/ui/button";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import type { Icon } from "@phosphor-icons/react";

/** An icon button of a theme card, named for the screen reader together with the theme */
export function ThemeAction({
  icon: Mark,
  label,
  theme,
  onClick,
}: {
  icon: Icon;
  label: string;
  theme: string;
  onClick: () => void;
}) {
  return (
    <Tooltip content={label}>
      <Button variant="ghost" size="icon-sm" aria-label={`${label}: ${theme}`} onClick={onClick}>
        <Mark />
      </Button>
    </Tooltip>
  );
}
