"use client";

import {
  Brain,
  ChartLineUp,
  ClockClockwise,
  DownloadSimple,
  HandWaving,
  LockKey,
  Palette,
  Plugs,
  PuzzlePiece,
  ShieldCheck,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";

export type StepKey =
  | "look"
  | "security"
  | "statistics"
  | "ai"
  | "modules"
  | "import"
  | "memory"
  | "jobs";

/** `totp` and `ownAi` are the words of a person who does not run the installation */
export type WelcomeStepKey = "hello" | "look" | "totp" | "ownAi" | "memory";

export interface StepMeta<Key extends string = StepKey | WelcomeStepKey> {
  key: Key;
  icon: ComponentType<{ weight?: "duotone" | "bold"; className?: string }>;
  skippable: boolean;
}

// order and skippability follow the spec, steps for missing features are not listed
export const STEPS: readonly StepMeta<StepKey>[] = [
  { key: "look", icon: Palette, skippable: false },
  { key: "security", icon: ShieldCheck, skippable: false },
  { key: "statistics", icon: ChartLineUp, skippable: false },
  { key: "ai", icon: Plugs, skippable: true },
  { key: "modules", icon: PuzzlePiece, skippable: true },
  { key: "import", icon: DownloadSimple, skippable: true },
  { key: "memory", icon: Brain, skippable: true },
  { key: "jobs", icon: ClockClockwise, skippable: true },
];

export const WELCOME_STEPS: readonly StepMeta<WelcomeStepKey>[] = [
  { key: "hello", icon: HandWaving, skippable: false },
  { key: "look", icon: Palette, skippable: false },
  { key: "totp", icon: LockKey, skippable: false },
  { key: "ownAi", icon: Plugs, skippable: true },
  { key: "memory", icon: Brain, skippable: true },
];
