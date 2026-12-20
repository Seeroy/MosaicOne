import { type FormField, fieldsOfSchema } from "@mosaic/renderer";
import { z } from "zod";
import type { ViewSource } from "../views.ts";
import { type OwnDefinition, definitionOf } from "./arrange.ts";
import { AssembledWidgetSchema } from "./assembled/definition.ts";
import { WIDGET_LIMITS } from "./assembled/limits.ts";
import { type HomeState, HomeViewParamsSchema, MAX_WIDGET_TITLE, replaceBuilt } from "./board.ts";

/** What the owner changes of a widget of their own on the screen; a part left out stays */
export const HomeWidgetEditSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_WIDGET_TITLE).optional(),
    /** the parameters of a pinned view, all of them */
    params: HomeViewParamsSchema.optional(),
    /** how often an assembled widget is computed again */
    everyMinutes: z
      .number()
      .int()
      .min(WIDGET_LIMITS.minEveryMinutes)
      .max(WIDGET_LIMITS.maxEveryMinutes)
      .optional(),
  })
  .meta({ id: "HomeWidgetEdit" });

export type HomeWidgetEdit = z.output<typeof HomeWidgetEditSchema>;

export type Edited =
  | { kind: "edited"; state: HomeState; title: string }
  | { kind: "missing" }
  /** a field this kind of widget does not have, or a definition that no longer fits its limits */
  | { kind: "refused"; field: keyof HomeWidgetEdit };

function inapplicable(own: OwnDefinition, edit: HomeWidgetEdit): keyof HomeWidgetEdit | null {
  if (edit.params !== undefined && own.kind !== "pinned") return "params";
  if (edit.everyMinutes !== undefined && own.kind !== "assembled") return "everyMinutes";
  return null;
}

export function editWidget(state: HomeState, id: string, edit: HomeWidgetEdit): Edited {
  const own = definitionOf(state, id);
  if (!own) return { kind: "missing" };
  const field = inapplicable(own, edit);
  if (field) return { kind: "refused", field };
  const title = edit.title ?? own.widget.title;
  const swap = <T extends { id: string }>(widgets: T[], next: T): T[] =>
    widgets.map((item) => (item.id === id ? next : item));
  switch (own.kind) {
    case "pinned": {
      const next = { ...own.widget, title, params: edit.params ?? own.widget.params };
      return { kind: "edited", title, state: { ...state, own: swap(state.own, next) } };
    }
    case "page":
      return {
        kind: "edited",
        title,
        state: { ...state, pages: swap(state.pages, { ...own.widget, title }) },
      };
    case "assembled": {
      const next = AssembledWidgetSchema.safeParse({
        ...own.widget,
        title,
        everyMinutes: edit.everyMinutes ?? own.widget.everyMinutes,
      });
      if (!next.success) return { kind: "refused", field: "title" };
      return { kind: "edited", title, state: replaceBuilt(state, next.data) };
    }
    default:
      return own satisfies never;
  }
}

const Properties = z.looseObject({
  properties: z.record(z.string(), z.looseObject({ format: z.string().optional() })),
  required: z.array(z.string()).optional(),
});

const Defaulted = z.looseObject({ default: z.json() });

// an id is not something a person types, and a parameter with a default may be left empty
function offered(jsonSchema: unknown): unknown {
  const parsed = Properties.safeParse(jsonSchema);
  if (!parsed.success) return null;
  const properties = Object.fromEntries(
    Object.entries(parsed.data.properties).filter(([, property]) => property.format !== "uuid"),
  );
  const required = (parsed.data.required ?? []).filter(
    (name) => !Defaulted.safeParse(properties[name]).success,
  );
  return { ...parsed.data, type: "object", properties, required };
}

/** The parameters of a pinned view that a form can edit, filled with what the widget holds */
export function paramFields(
  views: ViewSource,
  viewId: string,
  params: Readonly<Record<string, unknown>>,
): FormField[] {
  const view = views
    .contributions()
    .flatMap((contribution) => [...contribution.views])
    .find((candidate) => candidate.id === viewId);
  if (!view) return [];
  return fieldsOfSchema(offered(view.paramsSchema), params, (name, title) => title ?? name);
}
