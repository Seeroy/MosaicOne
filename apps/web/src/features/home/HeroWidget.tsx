"use client";

import { useDrafts } from "@/features/drafts/useDrafts";
import { Hero } from "./Hero";
import { goalsOf, messageOf } from "./home-model";
import type { DayData } from "./widgets";

export function HeroWidget({ day }: { day: DayData }) {
  const drafts = useDrafts();
  const goals = goalsOf(day.items, drafts.drafts.length);
  return (
    <Hero
      today={day.today}
      message={messageOf({ overdue: day.overdue, today: day.items, goals, now: day.now })}
      goals={goals}
      hour24={day.hour24}
    />
  );
}
