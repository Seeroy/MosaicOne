import { describe, expect, test } from "bun:test";
import type { LoadedAttachment } from "@mosaic/media";
import { z } from "zod";
import {
  createAttachmentTools,
  createImageTools,
  type ImageGenerationStore,
} from "./media-tools.ts";
import { artifactRefOf } from "./artifact-tools.ts";
import { coreToolHost } from "./core-tools.ts";
import { LongOperation } from "./long-operation.ts";
import { decideToolCall, type QueuedCalls } from "./confirm.ts";
import { stillWorking } from "./still-working.ts";
import { MemoryToolCalls } from "./testing/memory.ts";

const context = { userId: "u", locale: "en", timeZone: "UTC" };
const ID = "0198f5a2-0000-7000-8000-000000000001";

const csv = (rows: number): LoadedAttachment => ({
  type: "attachment",
  artifactId: ID,
  name: "big.csv",
  mime: "text/csv",
  size: 1,
  class: "csv",
  bytes: new TextEncoder().encode(
    `name,n\n${Array.from({ length: rows }, (_, index) => `row-${index},${index}`).join("\n")}`,
  ),
});

const host = (found: LoadedAttachment | null, describeImage?: () => Promise<string>) =>
  coreToolHost(createAttachmentTools({ find: async () => found, describeImage }));

describe("read_attachment", () => {
  test("pages through a document and says where the end is", async () => {
    const tools = host(csv(1500));
    const first = z2(await tools.run("read_attachment", { id: ID }, context));
    expect(first.page).toBe(1);
    expect(first.pages).toBeGreaterThan(2);
    const last = z2(await tools.run("read_attachment", { id: ID, page: first.pages }, context));
    expect(last.text).toContain("row-1499");
    const past = await tools.run("read_attachment", { id: ID, page: first.pages + 1 }, context);
    expect(JSON.stringify(past)).toContain("pages");
  });

  test("an unknown id is an error the model can read, not a throw", async () => {
    expect(JSON.stringify(await host(null).run("read_attachment", { id: ID }, context))).toContain(
      "No attachment",
    );
  });

  test("an image is described by the vision role, or the model is told there is none", async () => {
    const image: LoadedAttachment = { ...csv(1), class: "image", mime: "image/png" };
    const withVision = host(image, async () => "a cat");
    expect(JSON.stringify(await withVision.run("read_attachment", { id: ID }, context))).toContain(
      "a cat",
    );
    expect(JSON.stringify(await host(image).run("read_attachment", { id: ID }, context))).toContain(
      "no vision model",
    );
  });
});

const Page = z.object({ page: z.number(), pages: z.number(), text: z.string() });
const z2 = (value: unknown): z.output<typeof Page> => Page.parse(value);

const store = (
  used: number,
  limit: number,
): ImageGenerationStore & { made: string[]; trashed: string[]; held: () => number } => {
  const made: string[] = [];
  const trashed: string[] = [];
  let held = 0;
  return {
    made,
    trashed,
    held: () => held,
    reserve: async () => {
      if (used + held >= limit) return { ok: false, limit };
      held += 1;
      const release = async (): Promise<void> => void (held -= 1);
      return { ok: true, left: limit - used - held, release };
    },
    generate: async ({ prompt, title }) => {
      made.push(prompt);
      return { id: ID, title, kind: "image", version: 1 };
    },
    trash: async (id) => {
      trashed.push(id);
    },
  };
};

describe("generate_image", () => {
  test("is a reversible write: it runs at once and undo trashes the picture", async () => {
    const images = store(0, 3);
    const tools = coreToolHost(createImageTools(images));
    expect(tools.find("generate_image")).toMatchObject({ kind: "write", reversible: true });
    const started = await tools.run("generate_image", { prompt: "a lighthouse at dawn" }, context);
    const output = started instanceof LongOperation ? await started.done : started;
    expect(images.made).toEqual(["a lighthouse at dawn"]);
    expect(artifactRefOf("generate_image", output)).toMatchObject({ id: ID, kind: "image" });
    expect(output).toMatchObject({ leftToday: 2 });
    // the room is given back once the picture is on the books
    expect(images.held()).toBe(0);
    await tools.undo("generate_image", { prompt: "a lighthouse at dawn" }, context, output);
    expect(images.trashed).toEqual([ID]);
  });

  test("refuses once the day's limit is reached and generates nothing", async () => {
    const images = store(3, 3);
    const output = await coreToolHost(createImageTools(images)).run(
      "generate_image",
      { prompt: "one more lighthouse" },
      context,
    );
    expect(images.made).toEqual([]);
    expect(JSON.stringify(output)).toContain("daily limit of 3");
  });
});

async function pending(): Promise<{ toolCalls: MemoryToolCalls; id: string }> {
  const toolCalls = new MemoryToolCalls();
  const card = await toolCalls.create({
    runId: "r",
    callId: "c",
    name: "generate_image",
    title: "Picture",
    kind: "write",
    input: { prompt: "a lighthouse at dawn" },
    status: "pending",
    reversible: false,
  });
  return { toolCalls, id: card.id };
}

const queue = (put: QueuedCalls["queue"]): QueuedCalls => ({
  takes: (name) => name === "generate_image",
  admit: async () => undefined,
  queue: put,
});

describe("a generate_image card confirmed where nothing can draw", () => {
  const tools = coreToolHost(
    createImageTools({
      reserve: () => Promise.reject(new Error("not here")),
      generate: () => Promise.reject(new Error("not here")),
      trash: async () => undefined,
    }),
  );

  test("is queued, still working and gets its Undo back", async () => {
    const { toolCalls, id } = await pending();
    const queued: string[] = [];
    const decision = await decideToolCall(
      {
        tools,
        toolCalls,
        queued: queue(async (record) => {
          queued.push(record.id);
        }),
      },
      id,
      true,
      context,
    );
    expect(queued).toEqual([id]);
    expect(decision).toMatchObject({ queued: true, continuation: null });
    expect(decision.record).toMatchObject({ status: "ok", reversible: true });
    expect(stillWorking(decision.record.status, decision.record.output)).toBe(true);
  });

  test("keeps waiting when it could not be queued", async () => {
    const { toolCalls, id } = await pending();
    const lost = queue(() => Promise.reject(new Error("no queue")));
    await expect(
      decideToolCall({ tools, toolCalls, queued: lost }, id, true, context),
    ).rejects.toThrow("no queue");
    expect((await toolCalls.get(id))?.status).toBe("pending");
  });
});
