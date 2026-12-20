"use client";

import type { ModuleCommand } from "@mosaic/api-client";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Terminal } from "@phosphor-icons/react";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";

/** The tile of the module the command belongs to; a plain one while the command is not in the list */
export function CommandTile({ command }: { command: ModuleCommand | undefined }) {
  const Mark = command ? moduleIcon(command.module.tile.icon) : Terminal;
  return (
    <ModuleTile color={command?.module.tile.color ?? "core"}>
      <Mark weight="duotone" className="size-4" />
    </ModuleTile>
  );
}
