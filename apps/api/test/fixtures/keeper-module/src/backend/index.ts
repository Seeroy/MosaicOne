import { defineBackend, defineEntity, defineTool, type Generated } from "@mosaic/sdk";
import { z } from "zod";

interface Tables {
  receipt: {
    id: Generated<string>;
    user_id: string;
    title: string;
    photo_id: string | null;
    photo_bytes: number | null;
  };
}

const Receipt = z.object({
  title: z.string().min(1),
  photoId: z.uuid().meta({ format: "attachment" }).optional(),
});

/** A token that rotates and a receipt that keeps its photo; the isolated fixture is the same code */
export default defineBackend({
  activate(ctx) {
    const tool = <Input extends z.ZodType>(
      name: string,
      input: Input,
      run: Parameters<typeof defineTool<Input>>[0]["run"],
    ) =>
      defineTool({
        name: `${ctx.slug}.${name}`,
        label: { ru: name, en: name },
        description: name,
        kind: "read",
        input,
        run,
      });

    ctx.entities.register(
      defineEntity<typeof Receipt, Tables>({
        name: "receipt",
        title: { ru: "Чек", en: "Receipt" },
        schema: Receipt,
        commit: async ({ userId }, payload, tx) => {
          const photo = payload.photoId
            ? await ctx.attachments.read(userId, payload.photoId)
            : null;
          if (payload.photoId && !photo) throw new Error("the photo is gone");
          const row = await tx
            .insertInto("receipt")
            .values({
              user_id: userId,
              title: payload.title,
              photo_id: photo?.id ?? null,
              photo_bytes: photo?.bytes.byteLength ?? null,
            })
            .returning("id")
            .executeTakeFirstOrThrow();
          return { id: row.id };
        },
      }),
    );

    ctx.tools.register([
      tool("link", z.object({ token: z.string() }), async ({ input, ctx: run }) => {
        const { revision } = await ctx.vault.set(run.userId, "account.token", input.token);
        return { revision };
      }),
      tool("token", z.object({}), async ({ ctx: run }) => ({
        entry: await ctx.vault.get(run.userId, "account.token"),
        names: await ctx.vault.names(run.userId, "account."),
      })),
      tool(
        "replace",
        z.object({ revision: z.string(), token: z.string() }),
        async ({ input, ctx: run }) => ({
          entry: await ctx.vault.replace(run.userId, "account.token", input.revision, input.token),
        }),
      ),
      tool(
        "rotate",
        z.object({ revision: z.string(), fail: z.boolean().default(false) }),
        async ({ input, ctx: run }) => ({
          entry: await ctx.vault.refresh(
            run.userId,
            "account.token",
            input.revision,
            async (current) => {
              // slow enough that every caller of the race asks while the first one is renewing
              await Bun.sleep(600);
              if (input.fail) throw new Error("the service is down");
              await ctx.kv.set(run.userId, `renewal:${crypto.randomUUID()}`, true);
              return `${current}+`;
            },
          ),
        }),
      ),
      tool("unlink", z.object({}), async ({ ctx: run }) => ({
        gone: await ctx.vault.delete(run.userId, "account.token"),
      })),
      tool("files", z.object({}), async ({ ctx: run }) => ({
        files: (await run.attachments?.list()) ?? null,
      })),
      tool(
        "propose",
        z.object({ title: z.string(), photoId: z.uuid() }),
        async ({ input, ctx: run }) => {
          if (!run.attachments) throw new Error("not called from a chat");
          const photo = await run.attachments.keep(input.photoId);
          const draft = await ctx.drafts.create({
            userId: run.userId,
            entity: "receipt",
            payload: { title: input.title, photoId: photo.id },
          });
          return { draftId: draft.id };
        },
      ),
      tool("photo", z.object({ id: z.uuid() }), async ({ input, ctx: run }) => {
        const found = await ctx.attachments.read(run.userId, input.id);
        return found && { name: found.name, text: new TextDecoder().decode(found.bytes) };
      }),
      tool("drop", z.object({ id: z.uuid() }), async ({ input, ctx: run }) => ({
        released: await ctx.attachments.release(run.userId, input.id),
      })),
    ]);
  },
});
