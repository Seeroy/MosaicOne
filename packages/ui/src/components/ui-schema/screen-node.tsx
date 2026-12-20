"use client";

import { useContext } from "react";
import { Buttons } from "./buttons.tsx";
import { OptionsContext } from "./options.ts";
import { SchemaLink } from "./schema-link.tsx";
import { Screen } from "./screens.tsx";

export function SchemaScreen({
  node,
  renderNode,
  renderNodes,
}: {
  node: Parameters<typeof Screen>[0]["node"];
  renderNode: Parameters<typeof Screen>[0]["parts"]["node"];
  renderNodes: Parameters<typeof Screen>[0]["parts"]["nodes"];
}) {
  const { onAction, locale = "ru" } = useContext(OptionsContext);
  return (
    <Screen
      node={node}
      parts={{
        node: renderNode,
        nodes: renderNodes,
        buttons: (buttons) =>
          buttons && buttons.length > 0 ? <Buttons buttons={buttons} /> : null,
        link: (label, to) => <SchemaLink label={label} to={to} />,
        press: onAction ? (action) => void onAction(action) : undefined,
        locale,
      }}
    />
  );
}
