import type { ComponentType } from "react";
import type { SettingsPageKey } from "@/features/settings/sections.ts";

export type Destination =
  | "/chats"
  | "/"
  | "/artifacts"
  | `/artifacts?${string}`
  | "/calendar"
  | `/calendar?${string}`
  | "/memory"
  | `/memory?${string}`
  | "/notifications"
  | "/settings"
  | `/settings/${SettingsPageKey}`
  | `/settings/${SettingsPageKey}?${string}`
  | `/settings/jobs/${string}`
  | `/c/${string}`
  | `/projects/${string}`
  | `/m/${string}`;

export interface PaletteItem {
  id: string;
  label: string;
  /** other names it is found by */
  words?: string;
  group:
    | "go"
    | "settings"
    | "chat"
    | "project"
    | "message"
    | "memory"
    | "artifact"
    | "event"
    | "job"
    | "period"
    | "module"
    | "command";
  /** provider title, used as the group for module results */
  from?: string;
  /** matched line */
  snippet?: string | undefined;
  /** frame actions use `run` instead */
  href?: Destination;
  run?: () => void;
  /** the id of the element to show on the opened page */
  reveal?: string;
  icon: ComponentType<{ weight?: "duotone"; className?: string }>;
}

const FOUND = [
  "/artifacts?",
  "/calendar?",
  "/memory?",
  "/settings/jobs/",
  "/c/",
  "/projects/",
  "/m/",
] as const;

/** Only app screens are followed */
export const isFoundPath = (path: string): path is Destination =>
  FOUND.some((prefix) => path.startsWith(prefix));
