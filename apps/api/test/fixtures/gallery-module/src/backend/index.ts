import { defineBackend, defineTool } from "@mosaic/sdk";
import { z } from "zod";

/** A module that puts a report into the library and reads it back, for the artifact tests */
export default defineBackend({
  activate(ctx) {
    const make = defineTool({
      name: "gallery.make",
      label: { ru: "gallery.make", en: "gallery.make" },
      description: "Create an artifact",
      kind: "read",
      input: z.object({ title: z.string(), text: z.string() }),
      run: async ({ input, ctx: run }) =>
        ctx.artifacts.create({
          userId: run.userId,
          kind: "document",
          title: input.title,
          content: input.text,
          sourceRef: "report-1",
        }),
    });
    const revise = defineTool({
      name: "gallery.revise",
      label: { ru: "gallery.revise", en: "gallery.revise" },
      description: "Add a version to an artifact",
      kind: "read",
      input: z.object({ id: z.uuid(), text: z.string() }),
      run: async ({ input, ctx: run }) =>
        ctx.artifacts.update(run.userId, input.id, { content: input.text, note: "revised" }),
    });
    const peek = defineTool({
      name: "gallery.peek",
      label: { ru: "gallery.peek", en: "gallery.peek" },
      description: "Read an artifact and list the module's own",
      kind: "read",
      input: z.object({ id: z.uuid() }),
      run: async ({ input, ctx: run }) => ({
        found: await ctx.artifacts.get(run.userId, input.id),
        own: await ctx.artifacts.list(run.userId),
      }),
    });
    ctx.tools.register([make, revise, peek]);
  },
});
