"use client";

import type { HomeCoreWidgetId } from "@mosaic/api-client";
import {
  CalendarCheck,
  ChartBar,
  ChartPieSlice,
  Gauge,
  type Icon,
  NotePencil,
  PuzzlePiece,
  Robot,
  Rows,
  SunHorizon,
  Wallet,
} from "@phosphor-icons/react";
import type { Route } from "next";
import type { ReactNode } from "react";
import { BudgetCard } from "./BudgetCard";
import { ByModulesWidget } from "./ByModulesWidget";
import { DayRibbon } from "./DayRibbon";
import { DraftsWidget } from "./DraftsWidget";
import { HeroWidget } from "./HeroWidget";
import { type DayData } from "./widgets";
import { ActivityWidget } from "./ActivityWidget";
import { TodayWidget } from "./TodayWidget";
import { SourcesWidget } from "./SourcesWidget";
import { SpendingWidget } from "./SpendingWidget";
import { MetricsWidget } from "./MetricsWidget";

interface CoreWidgetContext {
  day: DayData;
  editing: boolean;
}

interface CoreWidget {
  icon: Icon;
  /** `card` gets a titled card from the board, `bare` draws its own surface */
  frame: "card" | "bare";
  /** shown only while something waits for the owner */
  onlyWhenWaiting?: boolean;
  /** link to the full screen, key in `home.widgets.more` */
  more?: (today: string) => { href: Route; label: "today" | "activity" | "spending" };
  render: (context: CoreWidgetContext) => ReactNode;
}

/** The list and default sizes come from the api (`packages/agent/src/home/catalog.ts`) */
const CORE_WIDGETS = {
  hero: { icon: SunHorizon, frame: "bare", render: ({ day }) => <HeroWidget day={day} /> },
  budget: { icon: Wallet, frame: "bare", render: () => <BudgetCard /> },
  drafts: {
    icon: NotePencil,
    frame: "bare",
    onlyWhenWaiting: true,
    render: ({ editing }) => <DraftsWidget editing={editing} />,
  },
  ribbon: {
    icon: Rows,
    frame: "bare",
    render: ({ day }) => (
      <DayRibbon items={day.items} today={day.today} now={day.now} hour24={day.hour24} />
    ),
  },
  metrics: { icon: Gauge, frame: "bare", render: ({ day }) => <MetricsWidget {...day} /> },
  spending: {
    icon: ChartBar,
    frame: "card",
    more: () => ({ href: "/settings/usage", label: "spending" }),
    render: () => <SpendingWidget />,
  },
  modules: {
    icon: ChartPieSlice,
    frame: "card",
    more: () => ({ href: "/settings/usage", label: "spending" }),
    render: () => <SourcesWidget />,
  },
  byModules: {
    icon: PuzzlePiece,
    frame: "card",
    more: () => ({ href: "/settings/usage", label: "spending" }),
    render: () => <ByModulesWidget />,
  },
  today: {
    icon: CalendarCheck,
    frame: "card",
    more: (today) => ({ href: `/calendar?view=day&date=${today}`, label: "today" }),
    render: ({ day }) => <TodayWidget {...day} />,
  },
  activity: {
    icon: Robot,
    frame: "card",
    more: () => ({ href: "/settings/audit", label: "activity" }),
    render: () => <ActivityWidget />,
  },
} as const satisfies Record<HomeCoreWidgetId, CoreWidget>;

export const coreWidgetOf = (id: HomeCoreWidgetId): CoreWidget => CORE_WIDGETS[id];
