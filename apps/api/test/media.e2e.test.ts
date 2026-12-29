import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { makeDocx, makePdf, makeXlsx, TINY_PNG } from "@mosaic/media/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let providerId = "";

const Sent = z.object({ messageId: z.string(), runId: z.string() });
const Attachment = z.object({
  id: z.string(),
  name: z.string(),
  mime: z.string(),
  size: z.number(),
  class: z.string(),
});

const call = apiCall(
  () => api.base,
  () => cookie,
);

const json = async <T extends z.ZodType>(
  response: Response,
  schema: T,
): Promise<z.output<typeof schema>> => schema.parse(await response.json());

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  providerId = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  ).id;
  fake.route("/models", { data: [{ id: "model-a" }, { id: "eyes" }] });
  await setRole("chat", "model-a");
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

beforeEach(() => {
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
});

const setRole = async (
  role: string,
  model: string,
  extra: Record<string, unknown> = {},
): Promise<void> => {
  const response = await call("PUT", `/api/ai/roles/${role}`, { providerId, model, ...extra });
  expect(response.status).toBe(200);
};

async function newChat(): Promise<string> {
  const created = await call("POST", "/api/conversations", { mode: "hub" });
  return z.object({ id: z.string() }).parse(await created.json()).id;
}

async function upload(fileName: string, bytes: Uint8Array, mime = "", conversationId?: string) {
  const response = await call("POST", "/api/attachments", {
    fileName,
    mime,
    contentBase64: Buffer.from(bytes).toString("base64"),
    ...(conversationId && { conversationId }),
  });
  return response;
}

async function attach(fileName: string, bytes: Uint8Array, mime = ""): Promise<string> {
  const response = await upload(fileName, bytes, mime);
  expect(response.status).toBe(201);
  return (await json(response, Attachment)).id;
}

async function send(
  conversationId: string,
  text: string,
  attachmentIds: string[] = [],
): Promise<z.output<typeof Sent>> {
  const response = await call("POST", `/api/conversations/${conversationId}/messages`, {
    text,
    attachmentIds,
  });
  expect(response.status).toBe(202);
  return json(response, Sent);
}

async function finished(runId: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const run = z
      .object({ status: z.string() })
      .parse(await (await call("GET", `/api/runs/${runId}`)).json());
    if (run.status !== "queued" && run.status !== "running") return;
    await Bun.sleep(50);
  }
  throw new Error("the run did not finish");
}

const Request = z.object({
  messages: z.array(
    z.object({ role: z.string(), content: z.unknown(), tool_call_id: z.string().optional() }),
  ),
});
const chatRequests = (): Array<z.output<typeof Request>> =>
  fake.requests
    .filter((item) => item.path.endsWith("/chat/completions"))
    .map((item) => Request.parse(item.body));

const lastUserContent = (request: z.output<typeof Request>): unknown =>
  request.messages.filter((message) => message.role === "user").at(-1)?.content;

const codeOf = async (response: Response): Promise<string> =>
  z.object({ code: z.string() }).parse(await response.json()).code;

const count = async (sql: string): Promise<number> =>
  Number((await api.admin.query(sql)).rows[0]?.n ?? 0);

describe("uploading", () => {
  test("a file becomes an artifact the owner owns, and the answer says what it is", async () => {
    const csv = new TextEncoder().encode("name,qty\nbolt,4\nnut,9\n");
    const response = await upload("parts.csv", csv, "text/csv");
    expect(response.status).toBe(201);
    const attachment = await json(response, Attachment);
    expect(attachment).toMatchObject({ name: "parts.csv", class: "csv", mime: "text/csv" });
    const artifact = await json(
      await call("GET", `/api/artifacts/${attachment.id}`),
      z.object({ artifact: z.object({ kind: z.string(), source: z.string() }) }),
    );
    expect(artifact.artifact).toMatchObject({ kind: "table", source: "owner" });
  });

  test("programs, empty files and oversized files are refused with catalog codes", async () => {
    const exe = await upload("setup.exe", new Uint8Array([1, 2, 3]));
    expect(exe.status).toBe(415);
    expect(await codeOf(exe)).toBe("ATTACHMENT_TYPE_NOT_ALLOWED");
    const big = await upload(
      "big.pdf",
      new Uint8Array(21 * 1024 * 1024).fill(97),
      "application/pdf",
    );
    expect(big.status).toBe(413);
    expect(await codeOf(big)).toBe("ATTACHMENT_TOO_LARGE");
  });

  test("a message may carry at most six files and only the owner's own", async () => {
    const chat = await newChat();
    const ids = await Promise.all(
      Array.from({ length: 7 }, (_, index) =>
        attach(`n${index}.txt`, new TextEncoder().encode("x"), "text/plain"),
      ),
    );
    const response = await call("POST", `/api/conversations/${chat}/messages`, {
      text: "too many",
      attachmentIds: ids,
    });
    expect(response.status).toBe(400);
    const foreign = await call("POST", `/api/conversations/${chat}/messages`, {
      text: "not mine",
      attachmentIds: ["01a227a9-c540-750d-9497-9565d6a3dca6"],
    });
    expect(foreign.status).toBe(404);
  });
});

const perMillion = (price: number | null) => ({
  prices: { inputPerM: price, outputPerM: price },
});

describe("what the model receives", () => {
  test("a csv is read into the message as Markdown and linked to it", async () => {
    const chat = await newChat();
    const id = await attach(
      "parts.csv",
      new TextEncoder().encode("name,qty\nbolt,4\nnut,9\n"),
      "text/csv",
    );
    fake.script({ text: "Two rows" });
    const sent = await send(chat, "sum it", [id]);
    await finished(sent.runId);
    const content = JSON.stringify(lastUserContent(chatRequests().at(-1) ?? { messages: [] }));
    expect(content).toContain("| bolt | 4 |");
    expect(content).toContain(id);
    const messages = z
      .object({
        messages: z.array(z.object({ role: z.string(), attachments: z.array(Attachment) })),
      })
      .parse(await (await call("GET", `/api/conversations/${chat}/messages`)).json());
    expect(messages.messages.find((message) => message.role === "user")?.attachments[0]?.name).toBe(
      "parts.csv",
    );
    expect(
      await count(`SELECT count(*)::int AS n FROM artifact WHERE message_id IS NOT NULL`),
    ).toBeGreaterThan(0);
  });

  test("a docx and an xlsx are turned into Markdown on our side", async () => {
    const chat = await newChat();
    const docx = await attach(
      "contract.docx",
      makeDocx({ heading: "Lease", paragraphs: ["Rent is 1200 per month."] }),
    );
    const xlsx = await attach(
      "statement.xlsx",
      makeXlsx([
        {
          name: "Jan",
          rows: [
            ["Item", "Sum"],
            ["Coffee", 4.5],
          ],
        },
      ]),
    );
    fake.script({ text: "Read both" });
    const sent = await send(chat, "what is in these", [docx, xlsx]);
    await finished(sent.runId);
    const content = JSON.stringify(lastUserContent(chatRequests().at(-1) ?? { messages: [] }));
    expect(content).toContain("# Lease");
    expect(content).toContain("Rent is 1200 per month.");
    expect(content).toContain("| Coffee | 4.5 |");
  });

  test("an image reaches a model that cannot see as a description from the vision role", async () => {
    await setRole("vision", "eyes", perMillion(100));
    await setRole("chat", "model-a", perMillion(1));
    const chat = await newChat();
    const id = await attach("receipt.png", TINY_PNG, "image/png");
    // the vision call comes first, then the answer of the chat model
    fake.script({ text: "A receipt: milk 3.20, total 3.20" }, { text: "Milk, 3.20" });
    const sent = await send(chat, "what did I buy", [id]);
    await finished(sent.runId);
    const [vision, answer] = chatRequests();
    expect(JSON.stringify(vision?.messages)).toContain("image_url");
    const text = JSON.stringify(lastUserContent(answer ?? { messages: [] }));
    expect(text).toContain("A receipt: milk 3.20");
    expect(text).not.toContain("image_url");
    expect(
      await count(
        `SELECT count(*)::int AS n FROM ai_usage WHERE role = 'vision' AND source LIKE 'run:%'`,
      ),
    ).toBe(1);
    // the total under the answer holds both calls: 15 tokens of each, at their own prices
    const history = await json(
      await call("GET", `/api/conversations/${chat}/messages`),
      z.object({
        messages: z.array(z.object({ usage: z.object({ costUsd: z.number() }).nullable() })),
      }),
    );
    expect(history.messages.at(-1)?.usage?.costUsd).toBeCloseTo((15 * 100 + 15 * 1) / 1e6, 10);
    await setRole("chat", "model-a", perMillion(null));
  });

  test("a model that sees gets the image itself", async () => {
    await setRole("chat", "model-a", { capabilityOverrides: { vision: true } });
    const chat = await newChat();
    const id = await attach("shot.png", TINY_PNG, "image/png");
    fake.script({ text: "A single pixel" });
    const sent = await send(chat, "look", [id]);
    await finished(sent.runId);
    expect(chatRequests()).toHaveLength(1);
    expect(JSON.stringify(lastUserContent(chatRequests()[0] ?? { messages: [] }))).toContain(
      "data:image/png;base64,",
    );
    await setRole("chat", "model-a", { capabilityOverrides: { vision: null } });
  });

  test("a pdf goes as a file part when the model takes it and as text otherwise", async () => {
    const id = await attach("bill.pdf", makePdf("Total due 99 EUR"), "application/pdf");
    const asText = await newChat();
    fake.script({ text: "99" });
    await finished((await send(asText, "how much", [id])).runId);
    const plain = JSON.stringify(lastUserContent(chatRequests().at(-1) ?? { messages: [] }));
    expect(plain).toContain("Total due 99 EUR");
    expect(plain).not.toContain('"type":"file"');

    await setRole("chat", "model-a", { capabilityOverrides: { pdf: true } });
    fake.requests.length = 0;
    const asFile = await newChat();
    fake.script({ text: "99" });
    await finished((await send(asFile, "how much", [id])).runId);
    expect(JSON.stringify(lastUserContent(chatRequests().at(-1) ?? { messages: [] }))).toContain(
      '"type":"file"',
    );
    await setRole("chat", "model-a", { capabilityOverrides: { pdf: null } });
  });

  test("read_attachment returns a long file page by page", async () => {
    const chat = await newChat();
    const rows = Array.from({ length: 900 }, (_, index) => `item-${index},${index}`).join("\n");
    const id = await attach("big.csv", new TextEncoder().encode(`name,n\n${rows}`), "text/csv");
    fake.script(
      { toolCalls: [{ name: "read_attachment", args: { id, page: 2 } }] },
      { text: "Looked at page two" },
    );
    const sent = await send(chat, "continue the file", [id]);
    await finished(sent.runId);
    const second = chatRequests()[1];
    const tool = second?.messages.find((message) => message.role === "tool");
    const result = z
      .object({ page: z.number(), pages: z.number(), text: z.string() })
      .parse(JSON.parse(String(tool?.content)));
    expect(result.page).toBe(2);
    expect(result.pages).toBeGreaterThan(2);
    expect(result.text).toContain("item-");
    // the first message already said the file was cut
    expect(JSON.stringify(lastUserContent(chatRequests()[0] ?? { messages: [] }))).toContain(
      "read_attachment",
    );
  });
});

describe("generating pictures", () => {
  const PNG_B64 = Buffer.from(TINY_PNG).toString("base64");

  test("generate_image makes an image artifact, counts it in ai_usage and can be undone", async () => {
    await setRole("image", "painter", { dailyLimit: 2 });
    fake.respond("/images/generations", {
      data: [{ b64_json: PNG_B64 }],
      usage: { input_tokens: 20, output_tokens: 100 },
    });
    const chat = await newChat();
    fake.script(
      { toolCalls: [{ name: "generate_image", args: { prompt: "a red bicycle, flat style" } }] },
      { text: "Done, here is the bicycle" },
    );
    const sent = await send(chat, "draw a bicycle");
    await finished(sent.runId);

    const image = (
      await api.admin.query(
        `SELECT id, kind, mime, source, conversation_id FROM artifact WHERE kind = 'image' AND source = 'agent'`,
      )
    ).rows[0];
    expect(image).toMatchObject({ kind: "image", mime: "image/png", source: "agent" });
    expect(await count(`SELECT count(*)::int AS n FROM ai_usage WHERE role = 'image'`)).toBe(1);
    const request = fake.requests.find((item) => item.path.endsWith("/images/generations"));
    expect(request?.body).toMatchObject({ prompt: "a red bicycle, flat style", model: "painter" });

    // the chat shows it as a card and the call can be undone
    const history = z
      .object({
        toolCalls: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            undoable: z.boolean(),
            artifact: z.object({ id: z.string(), kind: z.string() }).nullable(),
          }),
        ),
      })
      .parse(await (await call("GET", `/api/conversations/${chat}/messages`)).json());
    const made = history.toolCalls.find((item) => item.name === "generate_image");
    expect(made).toMatchObject({ undoable: true, artifact: { id: image?.id, kind: "image" } });
    const undone = await call("POST", `/api/tool-calls/${made?.id}/undo`);
    expect(undone.status).toBeLessThan(300);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM artifact WHERE id = '${image?.id}' AND deleted_at IS NOT NULL`,
      ),
    ).toBe(1);
  });

  test("the daily limit stops the next picture and the model is told", async () => {
    await setRole("image", "painter", { dailyLimit: 1 });
    fake.respond("/images/generations", { data: [{ b64_json: PNG_B64 }] });
    const before = await count(`SELECT count(*)::int AS n FROM ai_usage WHERE role = 'image'`);
    expect(before).toBeGreaterThanOrEqual(1);
    const chat = await newChat();
    fake.script(
      { toolCalls: [{ name: "generate_image", args: { prompt: "a blue boat at sunset" } }] },
      { text: "The limit is used up" },
    );
    const sent = await send(chat, "one more");
    await finished(sent.runId);
    expect(await count(`SELECT count(*)::int AS n FROM ai_usage WHERE role = 'image'`)).toBe(
      before,
    );
    const tool = chatRequests()[1]?.messages.find((message) => message.role === "tool");
    expect(String(tool?.content)).toContain("daily limit");
  });

  test("without an image role the tool is not offered at all", async () => {
    await api.admin.query(`DELETE FROM ai_assignment WHERE role = 'image'`);
    const chat = await newChat();
    fake.script({ text: "ok" });
    await finished((await send(chat, "hello")).runId);
    const request = fake.requests.find((item) => item.path.endsWith("/chat/completions"));
    expect(JSON.stringify(request?.body)).not.toContain("generate_image");
  });
});

async function waitingCard(prompt: string): Promise<{ chat: string; id: string }> {
  await setRole("image", "painter", { dailyLimit: 50 });
  const chat = await newChat();
  fake.script(
    { toolCalls: [{ name: "generate_image", args: { prompt } }] },
    { text: "Waiting for your yes" },
  );
  await finished((await send(chat, "draw it")).runId);
  const pending = await api.admin.query(
    `SELECT id FROM tool_call WHERE name = 'generate_image' AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
  );
  return { chat, id: z.object({ id: z.string() }).parse(pending.rows[0]).id };
}
const approve = (id: string): Promise<Response> =>
  call("POST", `/api/tool-calls/${id}/decision`, { approve: true });
const picturesOf = (runId: string): Promise<number> =>
  count(
    `SELECT count(*)::int AS n FROM artifact WHERE kind = 'image' AND source_ref = 'run:${runId}'`,
  );

describe("confirming a generate_image card", () => {
  const PNG_B64 = Buffer.from(TINY_PNG).toString("base64");
  const Card = z.object({
    id: z.string(),
    run_id: z.string(),
    status: z.string(),
    output: z.unknown(),
    error: z.string().nullable(),
  });
  const History = z.object({
    messages: z.array(z.object({ role: z.string(), text: z.string() })),
    toolCalls: z.array(
      z.object({
        id: z.string(),
        working: z.boolean(),
        undoable: z.boolean(),
        artifact: z.object({ id: z.string(), kind: z.string() }).nullable(),
      }),
    ),
  });

  beforeAll(async () => {
    const set = await call("PUT", "/api/confirmation-settings", { askBeforeWrite: true });
    expect(set.status).toBe(200);
  });
  afterAll(async () => {
    await call("PUT", "/api/confirmation-settings", { askBeforeWrite: false });
  });

  const cardOf = async (id: string): Promise<z.output<typeof Card>> =>
    Card.parse((await api.admin.query(`SELECT * FROM tool_call WHERE id = '${id}'`)).rows[0]);

  const historyOf = async (chat: string): Promise<z.output<typeof History>> =>
    json(await call("GET", `/api/conversations/${chat}/messages`), History);

  async function told(chat: string, start: string): Promise<z.output<typeof History>> {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const history = await historyOf(chat);
      if (history.messages.some((message) => message.text.startsWith(start))) return history;
      await Bun.sleep(50);
    }
    throw new Error(`the chat was never told "${start}"`);
  }

  test("the worker draws it once, counts it, audits it and it can be undone", async () => {
    fake.respond("/images/generations", { data: [{ b64_json: PNG_B64 }] });
    const { chat, id } = await waitingCard("a green kite over a hill");
    const [first, second] = await Promise.all([approve(id), approve(id)]);
    expect([first.status, second.status]).toContain(200);

    const history = await told(chat, "Готово");
    const card = await cardOf(id);
    expect(card.status).toBe("ok");
    expect(await picturesOf(card.run_id)).toBe(1);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM ai_usage WHERE role = 'image' AND source = 'run:${card.run_id}'`,
      ),
    ).toBe(1);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM audit_log WHERE action = 'tool.generate_image' AND resource_id = '${id}' AND result = 'success'`,
      ),
    ).toBeGreaterThanOrEqual(1);
    // the price of a picture is unknown here, so the total under the answer says so
    expect(
      await count(
        `SELECT count(*)::int AS n FROM agent_run WHERE id = '${card.run_id}' AND usage->'costUsd' = 'null'`,
      ),
    ).toBe(1);
    expect(history.toolCalls.find((item) => item.id === id)).toMatchObject({
      working: false,
      undoable: true,
      artifact: { kind: "image" },
    });
    expect((await call("POST", `/api/tool-calls/${id}/undo`)).status).toBeLessThan(300);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM artifact WHERE source_ref = 'run:${card.run_id}' AND deleted_at IS NOT NULL`,
      ),
    ).toBe(1);
    const again = await approve(id);
    expect(await codeOf(again)).toBe("TOOL_CALL_NOT_PENDING");
  });

  test("a used up day or a missing role refuses by code and the card keeps waiting", async () => {
    const { id } = await waitingCard("a red lantern at night");
    await setRole("image", "painter", { dailyLimit: 1 });
    const full = await approve(id);
    expect(full.status).toBe(429);
    expect(await codeOf(full)).toBe("AI_IMAGE_LIMIT_SPENT");
    await api.admin.query(`DELETE FROM ai_assignment WHERE role = 'image'`);
    expect(await codeOf(await approve(id))).toBe("AI_NOT_CONFIGURED");
    expect((await cardOf(id)).status).toBe("pending");
  });

  test("a drawing that fails ends the card with an error and the chat is told in words", async () => {
    fake.respond("/images/generations", { data: [] });
    const { chat, id } = await waitingCard("a paper boat in a puddle");
    expect((await approve(id)).status).toBe(200);
    await told(chat, "Не получилось");
    const card = await cardOf(id);
    expect(card.status).toBe("error");
    expect(card.error).not.toBeNull();
    expect(await picturesOf(card.run_id)).toBe(0);
  });
});

describe("voice", () => {
  test("a recording is transcribed with the voice role and nothing of it is stored", async () => {
    await setRole("voice", "whisper-1");
    fake.respond("/audio/transcriptions", { text: "remind me to call the dentist" });
    const before = await count(`SELECT count(*)::int AS n FROM artifact`);
    const response = await call("POST", "/api/voice/transcribe", {
      contentBase64: Buffer.from(new Uint8Array([79, 103, 103, 83, 0, 1, 2])).toString("base64"),
      mime: "audio/webm",
    });
    expect(response.status).toBe(200);
    expect((await json(response, z.object({ text: z.string() }))).text).toBe(
      "remind me to call the dentist",
    );
    expect(await count(`SELECT count(*)::int AS n FROM artifact`)).toBe(before);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM ai_usage WHERE role = 'voice' AND source = 'voice:web'`,
      ),
    ).toBe(1);
  });

  test("without a voice role the answer is the catalog code, not a crash", async () => {
    await api.admin.query(`DELETE FROM ai_assignment WHERE role = 'voice'`);
    const response = await call("POST", "/api/voice/transcribe", {
      contentBase64: Buffer.from(new Uint8Array([1, 2, 3])).toString("base64"),
    });
    expect(response.status).toBe(409);
    expect(await codeOf(response)).toBe("AI_NOT_CONFIGURED");
  });
});

describe("regenerate", () => {
  const Messages = z.object({
    messages: z.array(
      z.object({
        id: z.string(),
        role: z.string(),
        text: z.string(),
        variantOf: z.string().nullable(),
      }),
    ),
  });

  test("the last answer is made again as variant 2 and only the newest one goes back to the model", async () => {
    const chat = await newChat();
    fake.script({ text: "First answer" });
    await finished((await send(chat, "tell me a fact")).runId);

    fake.script({ text: "Second answer" });
    const again = await call("POST", `/api/conversations/${chat}/regenerate`);
    expect(again.status).toBe(202);
    await finished((await json(again, Sent)).runId);

    const listed = Messages.parse(
      await (await call("GET", `/api/conversations/${chat}/messages`)).json(),
    );
    const answers = listed.messages.filter((message) => message.role === "assistant");
    expect(answers.map((message) => message.text)).toEqual(["First answer", "Second answer"]);
    expect(answers[0]?.variantOf).toBeNull();
    expect(answers[1]?.variantOf).toBe(answers[0]?.id ?? "");
    // the second run saw the same question and not the first answer
    const rerun = chatRequests().at(-1);
    expect(JSON.stringify(rerun?.messages)).not.toContain("First answer");

    fake.script({ text: "Third" });
    await finished((await send(chat, "and another")).runId);
    const history = JSON.stringify(chatRequests().at(-1)?.messages);
    expect(history).toContain("Second answer");
    expect(history).not.toContain("First answer");
  });

  test("an answer that is not the last thing in the chat cannot be made again", async () => {
    const chat = await newChat();
    const refused = await call("POST", `/api/conversations/${chat}/regenerate`);
    expect(refused.status).toBe(409);
    expect(await codeOf(refused)).toBe("REGENERATE_NOT_ALLOWED");
  });
});
