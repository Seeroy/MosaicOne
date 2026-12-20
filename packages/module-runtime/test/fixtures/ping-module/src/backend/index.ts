import { defineBackend, defineTool, type Generated } from "@mosaic/sdk";
import { z } from "zod";

interface PingDb {
  ping_log: { id: Generated<string>; user_id: string; text: string; created_at: Generated<Date> };
}

export default defineBackend({
  activate(ctx) {
    const echo = defineTool({
      name: "ping.echo",
      label: { ru: "ping.echo", en: "ping.echo" },
      description: "Return the text and the process that ran the tool",
      kind: "read",
      input: z.object({ text: z.string().min(1).max(200) }),
      run: async ({ input }) => ({ text: input.text, process: ctx.process }),
    });

    const record = defineTool({
      name: "ping.record",
      label: { ru: "ping.record", en: "ping.record" },
      description: "Store the text for the owner and return how many records they have",
      kind: "write",
      input: z.object({ text: z.string().min(1).max(200) }),
      preview: async ({ input }) => ({ kind: "summary", text: `Store the note "${input.text}"` }),
      run: async ({ input, ctx: run }) => {
        const db = ctx.db<PingDb>();
        await db.insertInto("ping_log").values({ user_id: run.userId, text: input.text }).execute();
        const row = await db
          .selectFrom("ping_log")
          .where("user_id", "=", run.userId)
          .select((eb) => eb.fn.countAll<string>().as("count"))
          .executeTakeFirstOrThrow();
        return { count: Number(row.count) };
      },
    });

    const env = defineTool({
      name: "ping.env",
      label: { ru: "ping.env", en: "ping.env" },
      description: "List the names of environment variables the process sees, for isolation checks",
      kind: "read",
      input: z.object({}),
      run: async () => ({ names: Object.keys(process.env).toSorted() }),
    });

    // reversible: runs at once, "Undo" removes the newest record the tool made
    const stamp = defineTool({
      name: "ping.stamp",
      label: { ru: "ping.stamp", en: "ping.stamp" },
      description: "Add a timestamped record right away; can be undone for ten minutes",
      kind: "write",
      reversible: true,
      input: z.object({ text: z.string().min(1).max(200) }),
      run: async ({ input, ctx: run }) => {
        await ctx
          .db<PingDb>()
          .insertInto("ping_log")
          .values({ user_id: run.userId, text: input.text })
          .execute();
        return { stamped: input.text };
      },
      undo: async ({ input, ctx: run }) => {
        const db = ctx.db<PingDb>();
        const newest = await db
          .selectFrom("ping_log")
          .where("user_id", "=", run.userId)
          .where("text", "=", input.text)
          .orderBy("created_at", "desc")
          .select("id")
          .executeTakeFirst();
        if (newest) await db.deleteFrom("ping_log").where("id", "=", newest.id).execute();
        return { undone: Boolean(newest) };
      },
    });

    const clear = defineTool({
      name: "ping.clear",
      label: { ru: "ping.clear", en: "ping.clear" },
      description: "Delete every record of the owner",
      kind: "destructive",
      input: z.object({}),
      preview: async ({ ctx: run }) => {
        const row = await ctx
          .db<PingDb>()
          .selectFrom("ping_log")
          .where("user_id", "=", run.userId)
          .select((eb) => eb.fn.countAll<string>().as("count"))
          .executeTakeFirstOrThrow();
        return { kind: "summary", text: `Delete ${row.count} records` };
      },
      run: async ({ ctx: run }) => {
        await ctx.db<PingDb>().deleteFrom("ping_log").where("user_id", "=", run.userId).execute();
        return { cleared: true };
      },
    });

    ctx.tools.register([echo, record, env, stamp, clear]);
    ctx.http.routes([
      {
        method: "GET",
        path: "/ping",
        handler: () => ({ status: 200, body: { pong: true, process: ctx.process } }),
      },
    ]);
  },
});
