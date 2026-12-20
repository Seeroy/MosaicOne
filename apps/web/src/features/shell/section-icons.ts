import type { Icon } from "@phosphor-icons/react";
import type { ModuleIcon } from "@mosaic/sdk";
import { ICONS } from "@mosaic/ui/lib/icons";

// a name added to the SDK list fails to compile until @mosaic/ui draws it
export const MODULE_ICON_DRAWINGS: Readonly<Record<ModuleIcon, Icon>> = ICONS;
