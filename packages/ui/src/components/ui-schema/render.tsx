"use client";

import type { UiNode } from "@mosaic/renderer";
import type { ReactElement } from "react";
import { OptionsContext, type RenderOptions } from "./options.ts";
import { SchemaNode } from "./schema-node.tsx";

/** the `react` target of ADR-0004, the core checks the tree before it gets here */
export function UiSchema({
  schema,
  options = {},
}: {
  schema: UiNode;
  options?: RenderOptions;
}): ReactElement {
  return (
    <OptionsContext.Provider value={options}>
      <SchemaNode node={schema} />
    </OptionsContext.Provider>
  );
}

export function render(schema: UiNode, options?: RenderOptions): ReactElement {
  return <UiSchema schema={schema} {...(options ? { options } : {})} />;
}
