"use client";

import type { HomeBuiltWidget } from "@mosaic/api-client";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import { Card } from "@mosaic/ui/components/ui/card";
import { useLocale } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useAssembledWidget } from "./useAssembledWidget";

export function AssembledWidget({ widget }: { widget: HomeBuiltWidget }) {
  const locale = useLocale();
  const { node, problem, error } = useAssembledWidget(widget);
  const failure = problem ?? (error ? toProblem(error) : null);
  if (node) {
    return (
      <div className="flex grow flex-col gap-2">
        {failure && <ProblemNotice problem={failure} />}
        <div className="flex grow flex-col *:grow">
          <UiSchema schema={node} options={{ locale }} />
        </div>
      </div>
    );
  }
  return (
    <Card className="grow gap-3 p-4">
      <h2 className="truncate text-sm font-semibold">{widget.title}</h2>
      {failure ? (
        <ProblemNotice problem={failure} />
      ) : (
        <div className="bg-track rounded-small h-24 animate-pulse motion-reduce:animate-none" />
      )}
    </Card>
  );
}
