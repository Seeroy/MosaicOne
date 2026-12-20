import type { HomeBoard, HomeWidgetEdit } from "@mosaic/api-client";
import { applyFields, type FieldValue, type FormField } from "@mosaic/renderer";
import { z } from "zod";

const REFRESH_MINUTES = [5, 15, 30, 60, 180, 720, 1440] as const;

const ParamsSchema = z.record(z.string(), z.json());

export interface Editable {
  id: string;
  title: string;
  /** the parameters of a pinned view */
  params: Record<string, unknown>;
  fields: FormField[];
  /** null for a widget that is not computed on a schedule */
  everyMinutes: number | null;
}

export interface EditDraft {
  title: string;
  values: Readonly<Record<string, FieldValue | undefined>>;
  everyMinutes: number | null;
}

export function editableOf(board: HomeBoard, id: string): Editable | null {
  const pinned = board.own.find((widget) => widget.id === id);
  if (pinned) {
    const { title, params, fields } = pinned;
    return { id, title, params, fields, everyMinutes: null };
  }
  const built = board.built.find((widget) => widget.id === id);
  const plain = built ?? board.pages.find((widget) => widget.id === id);
  return plain
    ? { id, title: plain.title, params: {}, fields: [], everyMinutes: built?.everyMinutes ?? null }
    : null;
}

/** The agent may set any interval, so the current one is included */
export const refreshChoices = (current: number): number[] =>
  [...new Set<number>([...REFRESH_MINUTES, current])].toSorted((left, right) => left - right);

/** null if nothing changed */
export function editOf(widget: Editable, draft: EditDraft): HomeWidgetEdit | null {
  const title = draft.title.trim();
  const params = ParamsSchema.parse(applyFields(widget.params, widget.fields, draft.values));
  const edit: HomeWidgetEdit = {
    ...(title !== "" && title !== widget.title && { title }),
    ...(JSON.stringify(params) !== JSON.stringify(widget.params) && { params }),
    ...(draft.everyMinutes !== null &&
      draft.everyMinutes !== widget.everyMinutes && { everyMinutes: draft.everyMinutes }),
  };
  return Object.keys(edit).length > 0 ? edit : null;
}
