"use client";

import type { UiNode } from "@mosaic/renderer";
import { Card } from "@mosaic/ui/components/ui/card";
import type { ReactNode } from "react";
import { ActionButton } from "./action-button.tsx";
import { Badge } from "./schema-badge.tsx";
import { Buttons } from "./buttons.tsx";
import { ChartFigure } from "./chart-figure.tsx";
import { DataTable } from "./data-table.tsx";
import { EmptyState } from "./empty-state.tsx";
import { InlineText } from "./inline-text.tsx";
import { KeyValues } from "./key-values.tsx";
import { MeterBar } from "./meter-bar.tsx";
import { Row } from "./schema-row.tsx";
import { SchemaForm } from "./form-node.tsx";
import { SchemaLink } from "./schema-link.tsx";
import { SchemaScreen } from "./screen-node.tsx";
import { StatTile } from "./stat-tile.tsx";

// the two call each other, so they share a file
export function SchemaNode({ node }: { node: UiNode }): ReactNode {
  switch (node.type) {
    case "card":
      return (
        <Card className="gap-3 p-4">
          <header className="flex flex-col gap-0.5">
            <h3 className="text-[16px] leading-snug font-semibold">{node.title}</h3>
            {node.sub && <p className="text-muted-foreground text-[13px]">{node.sub}</p>}
          </header>
          <SchemaNodes nodes={node.children} />
          {node.actions && node.actions.length > 0 && <Buttons buttons={node.actions} />}
          {node.footer && (
            <footer className="border-border border-t pt-3">
              <SchemaNode node={node.footer} />
            </footer>
          )}
        </Card>
      );
    case "section":
      return (
        <section className="flex flex-col gap-2">
          <h4 className="text-meta font-mono text-[11px] tracking-[0.14em] uppercase">
            {node.title}
          </h4>
          <SchemaNodes nodes={node.children} />
        </section>
      );
    case "stat":
      return <StatTile node={node} />;
    case "list":
      return (
        <ul className="divide-border flex flex-col divide-y">
          {node.items.map((item, index) => (
            // rows have no id in the schema, their order is the identity
            // oxlint-disable-next-line react/no-array-index-key
            <li key={index} className="py-2 first:pt-0 last:pb-0">
              <Row row={item} />
            </li>
          ))}
        </ul>
      );
    case "row":
      return <Row row={node} />;
    case "table":
      return <DataTable node={node} />;
    case "kv":
      return <KeyValues node={node} />;
    case "chart":
      return <ChartFigure node={node} />;
    case "meter":
      return <MeterBar node={node} />;
    case "badge":
      return <Badge node={node} />;
    case "text":
      return <InlineText text={node.text} />;
    case "button":
      return <ActionButton node={node} />;
    case "link":
      return <SchemaLink label={node.label} to={node.to} />;
    case "empty":
      return <EmptyState node={node} />;
    case "divider":
      return <hr className="border-border" />;
    case "form":
      return <SchemaForm node={node} />;
    case "page":
    case "tabs":
    case "board":
    case "calendar":
    case "split":
    case "timeline":
      return (
        <SchemaScreen
          node={node}
          renderNode={(child) => <SchemaNode node={child} />}
          renderNodes={(children) => <SchemaNodes nodes={children} />}
        />
      );
    default:
      return node satisfies never;
  }
}

export function SchemaNodes({ nodes }: { nodes: readonly UiNode[] | undefined }) {
  if (!nodes || nodes.length === 0) return null;
  return (
    <>
      {nodes.map((child, index) => (
        // a schema is a static tree: a child is identified by its place
        // oxlint-disable-next-line react/no-array-index-key
        <SchemaNode key={index} node={child} />
      ))}
    </>
  );
}
