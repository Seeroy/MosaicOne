"use client";

import type { ScreenNode } from "@mosaic/renderer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@mosaic/ui/components/ui/tabs";
import { Circle } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { resolveIcon } from "../../lib/icons.ts";
import { MonthGrid } from "./month-grid.tsx";
import { ScreenBoard } from "./screen-board.tsx";
import type { ScreenParts } from "./screen-parts.ts";
import { Timeline } from "./timeline.tsx";

/** whole module pages drawn from the schema, without markup of their own */
export function Screen({ node, parts }: { node: ScreenNode; parts: ScreenParts }): ReactNode {
  switch (node.type) {
    case "page":
      return (
        <section className="mx-auto flex w-full max-w-[1080px] flex-col gap-4">
          <header className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[22px] leading-tight font-semibold tracking-tight">
                {node.title}
              </h2>
              {node.sub && <p className="text-muted-foreground text-sm">{node.sub}</p>}
            </div>
            {parts.buttons(node.actions)}
          </header>
          {parts.nodes(node.children)}
        </section>
      );
    case "tabs":
      return (
        <Tabs defaultValue={node.active ?? node.tabs[0]?.id}>
          <TabsList>
            {node.tabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id} icon={resolveIcon(tab.icon, Circle)}>
                {tab.label}
                {tab.count !== undefined && (
                  <span className="text-meta font-mono text-[11px] tabular-nums">{tab.count}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          {node.tabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id} className="flex flex-col gap-3">
              {parts.nodes(tab.children)}
            </TabsContent>
          ))}
        </Tabs>
      );
    case "board":
      return <ScreenBoard node={node} parts={parts} />;
    case "calendar":
      return <MonthGrid month={node.month} items={node.items} parts={parts} />;
    case "split":
      return (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0">{parts.node(node.main)}</div>
          <aside className="min-w-0">{parts.node(node.side)}</aside>
        </div>
      );
    case "timeline":
      return <Timeline items={node.items} now={node.now} press={parts.press} />;
    default:
      return node satisfies never;
  }
}
