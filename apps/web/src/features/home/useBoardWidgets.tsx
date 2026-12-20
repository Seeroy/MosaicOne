"use client";

import type { HomeBoard } from "@mosaic/api-client";
import { AppWindow, ChartBar, type Icon, PushPin, PuzzlePiece } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Route } from "next";
import type { ReactNode } from "react";
import { ModuleContent } from "@/shared/modules/ModuleContent";
import { useSlot } from "@/shared/modules/useSlot";
import { coreWidgetOf } from "./core-widgets";
import { AssembledWidget } from "./AssembledWidget";
import { PageWidget } from "./PageWidget";
import { PinnedWidget } from "./PinnedWidget";
import type { DayData } from "./widgets";

export interface BoardWidget {
  id: string;
  title: string;
  icon: Icon;
  group: "core" | "module" | "own";
  frame: "card" | "bare";
  onlyWhenWaiting: boolean;
  more: { href: Route; label: string } | null;
  render: (editing: boolean) => ReactNode;
}

export function useBoardWidgets(board: HomeBoard | undefined, day: DayData): BoardWidget[] {
  const t = useTranslations("home.widgets");
  const tiles = useSlot("home.widgets");
  const side = useSlot("home.side");

  const core = (board?.core ?? []).map(({ id }): BoardWidget => {
    const widget = coreWidgetOf(id);
    const more = widget.more?.(day.today);
    return {
      id,
      title: t(`names.${id}`),
      icon: widget.icon,
      group: "core",
      frame: widget.frame,
      onlyWhenWaiting: widget.onlyWhenWaiting === true,
      more: more ? { href: more.href, label: t(`more.${more.label}`) } : null,
      render: (editing) => widget.render({ day, editing }),
    };
  });
  const modules = [
    ...side.map((entry) => ({ entry, frame: "bare" as const, props: { date: day.today } })),
    ...tiles
      .filter((entry) => !side.some((other) => other.id === entry.id))
      .map((entry) => ({ entry, frame: "card" as const, props: { size: "normal" } })),
  ].map(({ entry, frame, props }): BoardWidget => ({
    id: entry.id,
    title: entry.name,
    icon: PuzzlePiece,
    group: "module",
    frame,
    onlyWhenWaiting: false,
    more: null,
    render: () => <ModuleContent slug={entry.slug} filling={entry.filling} props={props} />,
  }));
  const own = (board?.own ?? []).map((widget): BoardWidget => ({
    id: widget.id,
    title: widget.title,
    icon: PushPin,
    group: "own",
    frame: "bare",
    onlyWhenWaiting: false,
    more: null,
    render: () => <PinnedWidget widget={widget} />,
  }));
  const built = (board?.built ?? []).map((widget): BoardWidget => ({
    id: widget.id,
    title: widget.title,
    icon: ChartBar,
    group: "own",
    frame: "bare",
    onlyWhenWaiting: false,
    more: null,
    // remount on a changed definition, so it is requested again
    render: () => <AssembledWidget key={JSON.stringify(widget)} widget={widget} />,
  }));
  const pages = (board?.pages ?? []).map((widget): BoardWidget => ({
    id: widget.id,
    title: widget.title,
    icon: AppWindow,
    group: "own",
    frame: "bare",
    onlyWhenWaiting: false,
    more: null,
    // remount for other data, the old frame must not stay
    render: () => (
      <PageWidget key={JSON.stringify(widget)} widgetId={widget.id} title={widget.title} />
    ),
  }));
  return [...core, ...modules, ...own, ...built, ...pages];
}
