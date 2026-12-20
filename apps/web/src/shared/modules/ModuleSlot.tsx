"use client";

import type { SlotName } from "@mosaic/sdk";
import type { ModuleProps } from "./load-bundle.ts";
import { ModuleContent } from "./ModuleContent";
import { useSlot } from "./useSlot";

/** Renders nothing while no module fills it */
export function ModuleSlot({
  slot,
  props = {},
  componentProps,
  className,
}: {
  slot: SlotName;
  props?: ModuleProps;
  /** given to components only: a view would send them to the backend as its params */
  componentProps?: ModuleProps;
  className?: string;
}) {
  const entries = useSlot(slot);
  if (entries.length === 0) return null;
  return (
    <div data-slot-name={slot} {...(className !== undefined && { className })}>
      {entries.map((entry) => (
        <ModuleContent
          key={entry.id}
          slug={entry.slug}
          filling={entry.filling}
          props={entry.filling.kind === "component" ? { ...props, ...componentProps } : props}
        />
      ))}
    </div>
  );
}
