"use client";

import { useMemo, useState } from "react";
import { type CardUnit, cardUnits } from "./card-units.ts";
import type { CardView } from "./chat-state.ts";

export interface DraftGroups {
  units: CardUnit[];
  /** shows the cards of a group one by one */
  split(group: string): void;
}

export function useDraftGroups(cards: readonly CardView[]): DraftGroups {
  const [apart, setApart] = useState<ReadonlySet<string>>(new Set());
  const units = useMemo(() => cardUnits(cards, apart), [cards, apart]);
  return { units, split: (group) => setApart((current) => new Set(current).add(group)) };
}
