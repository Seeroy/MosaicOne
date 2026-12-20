import type { z } from "zod";
import type { OwnerContext } from "./common.ts";
import type { Localized } from "./entity.ts";

/** loose on purpose: the renderers own the exact node set, the core carries it as plain JSON */
export interface UiNode {
  readonly type: string;
  readonly [key: string]: unknown;
}

/** `t("today.title", { n: 3 })` looks the key up in the module's `locales` for the owner's language */
export type Translate = (key: string, params?: Readonly<Record<string, string | number>>) => string;

export const WIDGET_KINDS = ["list", "stat", "card", "draft"] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

export type ViewRunContext = OwnerContext;

/** `load` and `render` are apart so data can be cached and `render` stays pure for snapshot tests */
export interface ViewDefinition<Params extends z.ZodType = z.ZodType, Data = unknown> {
  /** `<slug>.<name>` */
  id: string;
  title?: Localized | undefined;
  params: Params;
  /** the shape a Telegram widget takes; without it the view is not offered as a widget */
  widget?: { kind: WidgetKind; maxItems?: number | undefined } | undefined;
  load(args: { params: z.output<Params>; ctx: ViewRunContext }): Promise<Data>;
  render(data: Data, t: Translate): UiNode;
}

export function defineView<Params extends z.ZodType, Data>(
  definition: ViewDefinition<Params, Data>,
): ViewDefinition<Params, Data> {
  if (!/^[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9-]*$/.test(definition.id)) {
    throw new Error(`View id ${definition.id} must look like "<slug>.<name>"`);
  }
  const maxItems = definition.widget?.maxItems;
  if (maxItems !== undefined && (!Number.isInteger(maxItems) || maxItems < 1)) {
    throw new Error(`View ${definition.id}: maxItems must be a positive integer`);
  }
  return definition;
}
