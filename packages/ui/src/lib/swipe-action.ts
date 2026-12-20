import type { Icon } from "@phosphor-icons/react";

export interface SwipeAction {
  label: string;
  icon: Icon;
  tone: "success" | "mnt" | "warn" | "danger";
  run: () => void;
}
