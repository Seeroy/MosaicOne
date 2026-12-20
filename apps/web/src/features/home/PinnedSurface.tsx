"use client";

import type { Action, UiNode } from "@mosaic/renderer";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import { Card } from "@mosaic/ui/components/ui/card";

export function PinnedSurface({
  title,
  node,
  locale,
  onAction,
  onNavigate,
}: {
  title: string;
  node: UiNode;
  locale: string;
  onAction: (action: Action) => Promise<void>;
  onNavigate: (to: string) => void;
}) {
  const drawn = <UiSchema schema={node} options={{ locale, onAction, onNavigate }} />;
  if (node.type === "card") return <div className="flex grow flex-col *:grow">{drawn}</div>;
  return (
    <Card className="grow gap-3 p-4">
      <h2 className="truncate text-sm font-semibold">{title}</h2>
      {drawn}
    </Card>
  );
}
