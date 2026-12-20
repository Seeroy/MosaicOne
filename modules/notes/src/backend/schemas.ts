import { z } from "zod";

const Title = z.string().trim().min(1).max(200);
const Body = z.string().max(50_000);
export const Id = z.uuid();
const Tags = z.array(z.string().trim().min(1).max(30)).max(20);

export const CreateInput = z.object({
  title: Title.describe("Short title, up to ten words, in the user's language"),
  body: Body.default("").describe("The text of the note, Markdown"),
  pinned: z.boolean().default(false),
  tags: Tags.optional().describe("Words to file the note under, such as home or ideas"),
});

export const UpdateInput = z
  .object({
    id: Id.describe("Note id from notes.search"),
    title: Title.optional(),
    body: Body.optional().describe("The whole new text: it replaces the old one"),
    pinned: z.boolean().optional(),
    tags: Tags.optional().describe("The whole new list of tags: it replaces the old one"),
  })
  .refine((value) => Object.keys(value).length > 1, {
    message: "Nothing to change: give a title, a body, tags or pinned",
  });

export const PatchBody = z.object({
  title: Title.optional(),
  body: Body.optional(),
  pinned: z.boolean().optional(),
  tags: Tags.optional(),
  archived: z.boolean().optional(),
});

export const ListQuery = z.object({
  q: z.string().max(200).optional(),
  archived: z.enum(["true", "false"]).default("false"),
});
