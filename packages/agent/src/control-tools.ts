import { z } from "zod";
import { PlanInputSchema, QuestionInputSchema } from "./plan.ts";
import type { ToolHost, ToolSpec } from "./ports.ts";

/** The two tools that steer a run rather than change data; the loop handles them itself */
export const UPDATE_PLAN = "update_plan";
export const ASK_USER = "ask_user";

const specs: ToolSpec[] = [
  {
    name: UPDATE_PLAN,
    label: { ru: "План", en: "Plan" },
    description:
      "For a task of three or more actions, or one that touches several modules: first look at the data with read tools, then call this with up to 12 steps, all pending. Each step has an action: read, write or delete. Mark a step in_progress when you start it and done or skipped when it ends; never change the texts of an approved plan. Do not use it for a question or a single action.",
    kind: "plan",
    reversible: false,
    inputSchema: z.toJSONSchema(PlanInputSchema),
  },
  {
    name: ASK_USER,
    label: { ru: "Вопрос", en: "Question" },
    description:
      "Ask the owner one clarifying question with 2 to 5 options when you truly cannot go on without the answer. One question at a time. Never ask what a tool can tell you.",
    kind: "ask",
    reversible: false,
    inputSchema: z.toJSONSchema(QuestionInputSchema),
  },
];

/** Their specs, so the model sees them; running them is the loop's job, never the host's */
export const controlToolHost: ToolHost = {
  list: () => specs,
  find: (name) => specs.find((spec) => spec.name === name),
  run: async (name) => {
    throw new Error(`${name} is handled by the agent loop`);
  },
  preview: async () => null,
  undo: async (name) => {
    throw new Error(`${name} cannot be undone`);
  },
};
