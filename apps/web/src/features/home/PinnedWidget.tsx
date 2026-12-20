"use client";

import type { HomeOwnWidgetView } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { ModuleFrame } from "@/shared/modules/ModuleFrame";
import { CorePinnedView } from "./CorePinnedView";
import { ModulePinnedView } from "./ModulePinnedView";
import { usePinnedView } from "./usePinnedView";

export function PinnedWidget({ widget }: { widget: HomeOwnWidgetView }) {
  const view = usePinnedView(widget);
  // keep the last good view while a refresh fails
  if (!view.node) {
    return (
      <Card className="grow gap-3 p-4">
        <h2 className="truncate text-sm font-semibold">{widget.title}</h2>
        {view.error ? (
          <ProblemNotice problem={toProblem(view.error)} />
        ) : (
          <div className="bg-track rounded-small h-24 animate-pulse motion-reduce:animate-none" />
        )}
      </Card>
    );
  }
  if (widget.module === null) return <CorePinnedView title={widget.title} node={view.node} />;
  return (
    <ModuleFrame slug={widget.module}>
      <ModulePinnedView title={widget.title} node={view.node} />
    </ModuleFrame>
  );
}
