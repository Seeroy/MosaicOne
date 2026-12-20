import { toLocale } from "@mosaic/i18n";
import { type CoreTool, defineCoreTool, JOB_DIGEST } from "@mosaic/agent";
import type { UiNode } from "@mosaic/renderer";
import { z } from "zod";

const MAX_ITEMS = 15;

const DigestInput = z.object({
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        url: z.string().regex(/^https?:\/\/\S+$/),
        summary: z.string().trim().min(1).max(400).describe("The point of it in one or two lines"),
        minutes: z.number().int().min(1).max(600).optional().describe("Reading time"),
      }),
    )
    .min(1)
    .max(MAX_ITEMS),
});

export type DigestItem = z.output<typeof DigestInput>["items"][number];

export interface DigestScope {
  jobId: string;
  title: string;
  language: string;
  /** "To notes" is offered only when the hub has a tool that saves a note */
  canNote: boolean;
}

export const NOTE_TOOL = "notes.create";
export const FEEDBACK_TOOL = "jobs_feedback";

const TEXTS = {
  ru: { less: "Не то", note: "В заметки", minutes: "мин" },
  en: { less: "Not this", note: "To notes", minutes: "min" },
} as const;

export function digestNode(scope: DigestScope, items: readonly DigestItem[]): UiNode {
  const texts = TEXTS[toLocale(scope.language)];
  return {
    type: "card",
    title: scope.title,
    children: [
      {
        type: "list",
        items: items.map((item) => ({
          type: "row",
          title: item.title,
          to: item.url,
          note: item.summary,
          ...(item.minutes !== undefined && { meta: `${item.minutes} ${texts.minutes}` }),
          actions: [
            ...(scope.canNote
              ? [
                  {
                    type: "button" as const,
                    label: texts.note,
                    action: {
                      tool: NOTE_TOOL,
                      input: { title: item.title, body: `${item.summary}\n\n${item.url}` },
                    },
                  },
                ]
              : []),
            {
              type: "button" as const,
              label: texts.less,
              variant: "ghost" as const,
              action: {
                tool: FEEDBACK_TOOL,
                input: { jobId: scope.jobId, kind: "less", note: item.title },
              },
            },
          ],
        })),
      },
    ],
  };
}

/** drawn by the core, so its buttons may save a note or tell the job "not this" */
export function createDigestTool(scope: DigestScope): CoreTool {
  return defineCoreTool({
    name: JOB_DIGEST,
    label: { ru: "Подборка", en: "Digest" },
    description:
      "Deliver a digest: when the result of this job is a list of articles, releases, posts or similar, pass the items here once instead of writing them out. The owner sees them as a list with links and buttons. Afterwards answer with one short sentence and do not repeat the items.",
    kind: "read",
    input: DigestInput,
    run: async ({ items }) => ({
      view: {
        id: "core.job_digest",
        params: {},
        widget: { kind: "list", maxItems: MAX_ITEMS },
        node: digestNode(scope, items),
      },
    }),
  });
}
