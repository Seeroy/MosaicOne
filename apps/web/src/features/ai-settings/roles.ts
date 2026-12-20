import type { AiRole } from "@mosaic/api-client";
import {
  ChatCircle,
  Eye,
  type Icon,
  ImageSquare,
  Lightning,
  MagnifyingGlass,
  Microphone,
  SpeakerHigh,
} from "@phosphor-icons/react";

export type RoleKey = AiRole["role"];

export const ROLES = [
  { key: "chat", icon: ChatCircle },
  { key: "fast", icon: Lightning },
  { key: "search", icon: MagnifyingGlass },
  { key: "vision", icon: Eye },
  { key: "voice", icon: Microphone },
  { key: "image", icon: ImageSquare },
  { key: "tts", icon: SpeakerHigh },
] as const satisfies ReadonlyArray<{ key: RoleKey; icon: Icon }>;

export const ROLE_KEYS = ROLES.map((role) => role.key);

/** Roles whose model reads and writes text, so what it can do and how it thinks matters */
export const isTextRole = (role: RoleKey): boolean =>
  role === "chat" || role === "fast" || role === "search" || role === "vision";

/** What happens while a role has no model of its own */
type Stand = "fast" | "chat" | "unneeded" | "unset";

export function standInOf(role: RoleKey, roles: readonly AiRole[]): Stand {
  const chat = roles.find((item) => item.role === "chat");
  switch (role) {
    case "search":
      if (roles.some((item) => item.role === "fast")) return "fast";
      return chat ? "chat" : "unset";
    case "vision":
      return chat?.effective.vision ? "unneeded" : "unset";
    case "chat":
    case "fast":
    case "voice":
    case "image":
    case "tts":
      return "unset";
    default:
      return role satisfies never;
  }
}
