import { canonical } from "./canonical.ts";
import { toLocale } from "@mosaic/i18n";
import {
  type Action,
  ActionSchema,
  childrenOf,
  type FormNode,
  ownActionsOf,
  renderText,
  type UiNode,
  UiNodeSchema,
} from "@mosaic/renderer";
import { callLine, WIDGET_KINDS } from "@mosaic/sdk";
import { z } from "zod";
import type { ToolCallContext, ToolHost, ToolSpec } from "./ports.ts";

export const SHOW_VIEW = "show_view";
/** The digest of an agent job: a view the core itself draws, so its buttons may call tools of any module */
export const JOB_DIGEST = "job_digest";
/** An assembled widget made or changed in a chat: the card is its preview (ADR-0049) */
export const HOME_BUILD_WIDGET = "home_build_widget";
export const HOME_CHANGE_WIDGET = "home_change_widget";
/** An HTML artifact placed on the main screen: the chat shows a card with a link, never the page (ADR-0055) */
export const HOME_ADD_PAGE = "home_add_page";

/** The tools whose output carries a view; a module tool that returns the same shape is only data */
const VIEW_TOOLS: ReadonlySet<string> = new Set([
  SHOW_VIEW,
  JOB_DIGEST,
  HOME_BUILD_WIDGET,
  HOME_CHANGE_WIDGET,
  HOME_ADD_PAGE,
]);

/** A view is stored with the call and sent to every client, so a runaway one is refused */
const MAX_VIEW_CHARS = 64_000;

export const ToolViewSchema = z.object({
  /** `<slug>.<name>` */
  id: z.string().min(1),
  /** what the view was loaded with, to load it again after one of its buttons changed the data */
  params: z.unknown(),
  /** the shape of a Telegram widget; null when the view is not offered as one */
  widget: z
    .object({ kind: z.enum(WIDGET_KINDS), maxItems: z.number().int().nullable() })
    .nullable(),
  node: UiNodeSchema,
});

export type ToolView = z.output<typeof ToolViewSchema>;

const ShownSchema = z.object({ view: ToolViewSchema });

/** The view a call showed, null for every other tool and for a malformed output */
export function viewOf(toolName: string, output: unknown): ToolView | null {
  if (!VIEW_TOOLS.has(toolName)) return null;
  const parsed = ShownSchema.safeParse(output);
  return parsed.success ? parsed.data.view : null;
}

/** What the model reads of a view: its text rendering, never the tree */
export const viewSummary = (view: ToolView): { shown: string; text: string } => ({
  shown: view.id,
  text: renderText(view.node),
});

const BesideSchema = z.record(z.string(), z.unknown()).catch({});
const MAX_SUMMARY_BESIDE = 3000;

/** only the text is cut shorter, "Undo" needs the rest and the whole must stay parseable */
export function viewResult(output: unknown, view: ToolView): unknown {
  const { view: _tree, ...beside } = BesideSchema.parse(output);
  const summary = viewSummary(view);
  if (Object.keys(beside).length === 0) return summary;
  return { ...beside, ...summary, text: summary.text.slice(0, MAX_SUMMARY_BESIDE) };
}

interface ViewInfoRef {
  id: string;
  paramsSchema: Record<string, unknown>;
  /** what the view is called wherever it needs a name of its own, such as a widget of the main screen */
  title?: { ru: string; en: string } | null | undefined;
}

/** The views of installed modules; ModuleManager satisfies it as is */
export interface ViewSource {
  contributions(): ReadonlyArray<{ views: readonly ViewInfoRef[] }>;
  /** a view the core draws itself: its buttons may call the tools of any module */
  isCore?(viewId: string): boolean;
  renderView(
    viewId: string,
    params: unknown,
    context: ToolCallContext,
  ): Promise<{ widget: { kind: string; maxItems: number | null } | null; node: unknown }>;
}

const listViews = (source: ViewSource): ViewInfoRef[] =>
  source.contributions().flatMap((contribution) => [...contribution.views]);

export async function loadView(
  source: ViewSource,
  viewId: string,
  params: unknown,
  context: ToolCallContext,
): Promise<ToolView> {
  if (!listViews(source).some((view) => view.id === viewId))
    throw new Error(`Unknown view ${viewId}`);
  const rendered = await source.renderView(viewId, params ?? {}, context);
  const view = ToolViewSchema.parse({
    id: viewId,
    params: params ?? {},
    widget: rendered.widget,
    node: rendered.node,
  });
  if (JSON.stringify(view.node).length > MAX_VIEW_CHARS)
    throw new Error(`View ${viewId} is too large, narrow it with parameters`);
  return view;
}

const ShowViewInput = z.object({
  view: z.string().min(1).describe("The id of the view, `<module>.<name>`"),
  params: z.record(z.string(), z.unknown()).optional(),
});

const SHOW_LABEL = { ru: "Показываю на экране", en: "Show on screen" } as const;

/** "Show on screen: Tasks for today"; a view without a title of its own leaves the label alone */
function showLine(source: ViewSource, input: unknown, locale: string): string {
  const asked = ShowViewInput.safeParse(input);
  const view = asked.success
    ? listViews(source).find((item) => item.id === asked.data.view)
    : undefined;
  return callLine(SHOW_LABEL, locale, view?.title?.[toLocale(locale)] ?? null);
}

/** the schema of the params without what only a validator reads */
const paramsLine = ({ id, paramsSchema }: ViewInfoRef): string => {
  const { $schema: _dialect, additionalProperties: _open, ...params } = paramsSchema;
  return `- ${id}: params ${JSON.stringify(params)}`;
};

const showSpec = (views: readonly ViewInfoRef[]): ToolSpec | null =>
  views.length === 0
    ? null
    : {
        name: SHOW_VIEW,
        label: SHOW_LABEL,
        description: `Show the owner a live view of their data with buttons, instead of retyping a list. Use it when they ask to see something a view covers, then answer in one short line. Views:\n${views.map(paramsLine).join("\n")}`,
        kind: "read",
        reversible: false,
        inputSchema: z.toJSONSchema(ShowViewInput),
        // a view belongs to the group its id starts with
        narrow: (hidden) =>
          showSpec(views.filter((view) => !hidden(view.id.slice(0, view.id.indexOf("."))))),
      };

/** read on every call since modules come and go, no views means no tool */
export function viewToolHost(source: ViewSource): ToolHost {
  const spec = (): ToolSpec | null => showSpec(listViews(source));
  return {
    list: () => {
      const current = spec();
      return current ? [current] : [];
    },
    find: (name) => (name === SHOW_VIEW ? (spec() ?? undefined) : undefined),
    run: async (_name, input, context) => {
      const parsed = ShowViewInput.parse(input);
      return { view: await loadView(source, parsed.view, parsed.params, context) };
    },
    summary: async (_name, input, context) => showLine(source, input, context.locale),
    preview: async () => null,
    undo: async () => {
      throw new Error(`${SHOW_VIEW} cannot be undone`);
    },
  };
}

/** Every action a button of the tree can send */
export const actionsOf = (node: UiNode): Action[] => [
  ...ownActionsOf(node),
  ...childrenOf(node).flatMap(actionsOf),
];

const formsOf = (node: UiNode): FormNode[] =>
  node.type === "form" ? [node] : childrenOf(node).flatMap(formsOf);

const InputSchema = z.record(z.string(), z.unknown()).catch({});

/** view keys must be untouched and anything extra must be a form field */
function fitsForm(form: FormNode, action: Extract<Action, { tool: string }>): boolean {
  if (action.tool !== form.submit.action.tool) return false;
  const base = InputSchema.parse(form.submit.action.input ?? {});
  const sent = InputSchema.parse(action.input ?? {});
  const fields = new Set(form.fields.map((field) => field.name));
  const fixed = Object.keys(base).filter((key) => !fields.has(key));
  return (
    fixed.every((key) => canonical(sent[key]) === canonical(base[key])) &&
    Object.keys(sent).every((key) => fields.has(key) || fixed.includes(key))
  );
}

/** The parsed action when a button of this very tree sends it; null for anything the owner was never shown */
export function findAction(node: UiNode, action: unknown): Action | null {
  const parsed = ActionSchema.safeParse(action);
  if (!parsed.success) return null;
  const wanted = canonical(parsed.data);
  const drawn = actionsOf(node).find((candidate) => canonical(candidate) === wanted);
  if (drawn) return drawn;
  const sent = parsed.data;
  return "tool" in sent && formsOf(node).some((form) => fitsForm(form, sent)) ? sent : null;
}
