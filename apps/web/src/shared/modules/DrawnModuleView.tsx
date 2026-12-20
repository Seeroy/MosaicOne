"use client";

import { renderModuleView } from "@mosaic/api-client";
import { UiNodeSchema } from "@mosaic/renderer";
import { useLocale, useNavigate, useAction } from "@mosaic/sdk/frontend";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import { useQuery } from "@tanstack/react-query";
import { schemas } from "@mosaic/api-client";
import { toProblem } from "../api/problem";
import { ProblemNotice } from "../errors/ProblemNotice";
import type { ModuleProps } from "./load-bundle.ts";
import { ModulePending } from "./ModulePending";

export function DrawnModuleView({
  slug,
  view,
  params,
  screen,
}: {
  slug: string;
  view: string;
  params: ModuleProps;
  screen: boolean;
}) {
  const locale = useLocale();
  const navigate = useNavigate();
  const action = useAction();
  const drawn = useQuery({
    // under the module prefix, so data changes refetch it
    queryKey: ["module", slug, "view", view, params],
    queryFn: async ({ signal }) => {
      // only what survives JSON is sent
      const body = schemas.zModuleViewRequest.parse({
        view,
        params: JSON.parse(JSON.stringify(params)),
      });
      const { data } = await renderModuleView({
        path: { slug },
        body: { view: body.view, ...(body.params && { params: body.params }) },
        signal,
        throwOnError: true,
      });
      return UiNodeSchema.parse(data.node);
    },
  });
  if (drawn.error) return <ProblemNotice problem={toProblem(drawn.error)} />;
  if (!drawn.data) return <ModulePending screen={screen} />;
  return (
    <UiSchema
      schema={drawn.data}
      options={{
        locale,
        onNavigate: navigate,
        onAction: async (next) => {
          await action.run(next);
        },
      }}
    />
  );
}
