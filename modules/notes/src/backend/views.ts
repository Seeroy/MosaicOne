import { defineView, type Translate, type UiNode } from "@mosaic/sdk";
import { z } from "zod";
import type { NoteSummary, NotesStore } from "./notes-store.ts";

const MAX_ITEMS = 5;
const Limit = z.number().int().min(1).max(20).default(MAX_ITEMS);

const dayOf = (moment: Date, locale: string, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone }).format(moment);

interface Listed {
  notes: NoteSummary[];
  locale: string;
  timeZone: string;
}

const rows = (data: Listed, t: Translate): UiNode => ({
  type: "list",
  items: data.notes.map((note) => ({
    type: "row",
    title: note.title,
    icon: note.pinned ? "push-pin" : "note",
    meta: dayOf(note.updatedAt, data.locale, data.timeZone),
    ...(note.snippet !== "" && { note: note.snippet.replace(/\s+/g, " ").trim() }),
    to: `/m/notes/${note.id}`,
    actions: [
      {
        type: "button",
        label: t("view.archive"),
        action: { tool: "notes.archive", input: { id: note.id, archived: true } },
        variant: "ghost",
      },
    ],
  })),
});

const listCard = (data: Listed, t: Translate, title: string, empty: string): UiNode => ({
  type: "card",
  title,
  children: [data.notes.length > 0 ? rows(data, t) : { type: "empty", title: empty, icon: "note" }],
  footer: { type: "link", label: t("view.open"), to: "/m/notes" },
});

export function notesViews(store: NotesStore) {
  const pinned = defineView({
    id: "notes.pinned",
    title: { ru: "Закреплённые заметки", en: "Pinned notes" },
    params: z.object({ limit: Limit }),
    widget: { kind: "list", maxItems: MAX_ITEMS },
    load: async ({ params, ctx }) => {
      // the list puts pinned notes first, so its first page holds every pinned one that fits
      const list = await store.list(ctx.userId, { archived: false, limit: params.limit });
      return {
        notes: list.filter((note) => note.pinned),
        locale: ctx.locale,
        timeZone: ctx.timeZone,
      };
    },
    render: (data, t) => listCard(data, t, t("view.pinned.title"), t("view.pinned.empty")),
  });

  const recent = defineView({
    id: "notes.recent",
    title: { ru: "Заметки", en: "Notes" },
    params: z.object({
      limit: Limit,
      query: z.string().max(200).optional().describe("Words to look for in the title or text"),
    }),
    widget: { kind: "list", maxItems: MAX_ITEMS },
    load: async ({ params, ctx }) => ({
      notes: await store.list(ctx.userId, {
        query: params.query,
        archived: false,
        limit: params.limit,
      }),
      locale: ctx.locale,
      timeZone: ctx.timeZone,
    }),
    render: (data, t) => listCard(data, t, t("view.recent.title"), t("view.recent.empty")),
  });

  const note = defineView({
    id: "notes.note",
    title: { ru: "Заметка", en: "Note" },
    params: z.object({ id: z.uuid().describe("Note id from notes.search") }),
    widget: { kind: "card" },
    load: async ({ params, ctx }) => ({
      found: await store.get(ctx.userId, params.id),
      locale: ctx.locale,
      timeZone: ctx.timeZone,
    }),
    render: ({ found, locale, timeZone }, t): UiNode =>
      found
        ? {
            type: "card",
            title: found.title,
            sub: dayOf(found.updatedAt, locale, timeZone),
            children: found.body.trim() === "" ? [] : [{ type: "text", text: found.body }],
            footer: { type: "link", label: t("view.openNote"), to: `/m/notes/${found.id}` },
          }
        : { type: "empty", title: t("view.missing"), icon: "note" },
  });

  return [pinned, recent, note];
}
