import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";

export const DRAFT_EDIT = "draft_edit";

/** The one module draft the owner replied to; which one it is comes from their message, never from the model */
export interface DraftEditor {
  /** rejects a payload the schema of the entity refuses and a draft that waits no more */
  replace(payload: Record<string, z.core.util.JSONType>): Promise<void>;
}

/** only a draft changes and no owner data, so it runs like the tools that create drafts */
export function createDraftEditTool(editor: DraftEditor): CoreTool {
  return defineCoreTool({
    name: DRAFT_EDIT,
    label: { ru: "Исправить черновик", en: "Change the draft" },
    description:
      "Replace the fields of the module draft the owner replied to. Send the whole corrected payload. Nothing is saved: the draft keeps waiting for the owner's button on its new card.",
    kind: "read",
    input: z.object({ payload: z.record(z.string(), z.json()) }),
    run: async ({ payload }) => {
      await editor.replace(payload);
      return { changed: true, note: "The draft still waits for the owner. It is not saved." };
    },
  });
}
