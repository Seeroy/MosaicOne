import type { UiNode } from "./node-types.ts";

/** Trees every target is rendered from in the tests: the shapes a module's view returns */

export const tasksToday: UiNode = {
  type: "card",
  title: "Today",
  sub: "3 tasks",
  children: [
    {
      type: "list",
      items: [
        {
          type: "row",
          title: "Send the Acme invoice",
          meta: "10:00",
          tone: "down",
          badges: [{ type: "badge", text: "overdue", tone: "down" }],
          actions: [
            {
              type: "button",
              label: "Done",
              action: { tool: "tasks.complete", input: { id: "t1" } },
            },
            {
              type: "button",
              label: "Snooze",
              variant: "ghost",
              action: { tool: "tasks.snooze", input: { id: "t1" } },
            },
          ],
        },
        { type: "row", title: "Call the dentist", meta: "12:30", tone: "up" },
        { type: "row", title: "Buy oat milk", meta: "evening" },
      ],
    },
  ],
  footer: { type: "link", label: "Open", to: "/m/tasks/today" },
};

export const manyRows: UiNode = {
  type: "card",
  title: "Backlog",
  children: [
    {
      type: "list",
      items: Array.from({ length: 30 }, (_, index) => ({
        type: "row" as const,
        title: `Task number ${index + 1} with a fairly long title`,
        meta: "tomorrow, 09:00",
        tone: "mnt" as const,
        actions: [
          {
            type: "button" as const,
            label: "Done",
            action: { tool: "tasks.complete", input: { id: `t${index}` } },
          },
        ],
      })),
    },
  ],
};

export const balance: UiNode = {
  type: "stat",
  label: "Balance",
  value: "12 480 ₽",
  trend: { text: "+3.2% this week", tone: "up" },
  spark: [10, 12, 11, 14, 18, 17, 21],
};

export const noteCard: UiNode = {
  type: "card",
  title: "Standup notes",
  sub: "Acme · yesterday",
  children: [
    {
      type: "kv",
      items: [
        { label: "Project", value: "Acme" },
        { label: "Owner", value: "alex@acme.test" },
      ],
    },
    { type: "text", text: "Ship the **beta** on Friday" },
    { type: "meter", label: "Progress", value: 3, max: 5 },
    { type: "divider" },
    {
      type: "table",
      columns: ["Day", "Hours"],
      rows: [
        ["Mon", "6"],
        ["Tue", "7"],
      ],
    },
    { type: "chart", kind: "line", values: [1, 2, 3], label: "Trend" },
    { type: "empty", title: "No more items", text: "All caught up" },
  ],
};

export const draft: UiNode = {
  type: "card",
  title: "Reminder: change the oil",
  sub: "new",
  children: [
    {
      type: "kv",
      items: [
        { label: "When", value: "Fri, 19:00" },
        { label: "Repeat", value: "never" },
      ],
    },
  ],
  actions: [
    {
      type: "button",
      label: "Save",
      variant: "primary",
      action: { tool: "draft.save", input: { id: "d1" } },
    },
    { type: "button", label: "Edit", action: { open: "reminders.edit", params: { id: "d1" } } },
    {
      type: "button",
      label: "Cancel",
      variant: "ghost",
      action: { tool: "draft.discard", input: { id: "d1" } },
    },
  ],
};
