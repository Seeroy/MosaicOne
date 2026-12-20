import type { Conversation } from "@mosaic/api-client";
import { Brain, ChatCircleDots, ShieldCheck, type Icon } from "@phosphor-icons/react";

export type ChatMode = Conversation["mode"];

export const MODES = ["hub", "memory", "clean"] as const satisfies readonly ChatMode[];

export const MODE_ICON = {
  hub: ChatCircleDots,
  memory: Brain,
  clean: ShieldCheck,
} as const satisfies Record<ChatMode, Icon>;
