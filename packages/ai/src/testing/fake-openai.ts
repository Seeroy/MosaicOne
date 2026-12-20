/** A local OpenAI-compatible server for tests: scripted chat turns, recorded requests, canned GET routes */
import { z } from "zod";

export interface ScriptedToolCall {
  name: string;
  /** a JSON object or a raw string, to test broken arguments */
  args: Record<string, unknown> | string;
  /** fields a provider of its own adds to a call, such as Gemini's `extra_content` */
  extraContent?: Record<string, unknown>;
}

export type ScriptedTurn =
  | {
      text?: string;
      reasoning?: string;
      toolCalls?: ScriptedToolCall[];
      usage?: Record<string, unknown>;
      /** delay between chunks, to test stopping a run */
      chunkDelayMs?: number;
    }
  | { status: number; body?: Record<string, unknown>; headers?: Record<string, string> };

export interface RecordedRequest {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}

export interface FakeOpenAi {
  /** pass as baseUrl */
  url: string;
  requests: RecordedRequest[];
  /** queues the next chat answers in order */
  script(...turns: ScriptedTurn[]): void;
  /** forgets the queued answers and says how many were never asked for */
  clearScript(): number;
  /** forgets the queued answers and says how many were never asked for */
  clearScript(): number;
  /** answers for GET routes like /models and /balance */
  route(path: string, body: unknown): void;
  /** the answer to a POST other than a chat completion, such as /images/generations or /audio/transcriptions */
  respond(path: string, body: unknown): void;
  stop(): Promise<void>;
}

const DEFAULT_USAGE = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 };
const encoder = new TextEncoder();
const BodySchema = z.record(z.string(), z.unknown());

const sse = (payload: unknown): Uint8Array =>
  encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);

function chunk(delta: Record<string, unknown>, finish: string | null = null): Uint8Array {
  return sse({
    id: "chatcmpl-fake",
    object: "chat.completion.chunk",
    created: 0,
    model: "fake-model",
    choices: [{ index: 0, delta, finish_reason: finish }],
  });
}

function streamTurn(turn: Extract<ScriptedTurn, { text?: string }>): ReadableStream<Uint8Array> {
  const pieces: Uint8Array[] = [chunk({ role: "assistant" })];
  if (turn.reasoning) pieces.push(chunk({ reasoning_content: turn.reasoning }));
  // text arrives in small pieces like a real stream
  for (const part of (turn.text ?? "").match(/.{1,6}/gs) ?? [])
    pieces.push(chunk({ content: part }));
  (turn.toolCalls ?? []).forEach((call, index) => {
    const args = typeof call.args === "string" ? call.args : JSON.stringify(call.args);
    pieces.push(
      chunk({
        tool_calls: [
          {
            index,
            id: `call_${index}`,
            type: "function",
            function: { name: call.name, arguments: "" },
            ...(call.extraContent && { extra_content: call.extraContent }),
          },
        ],
      }),
      chunk({ tool_calls: [{ index, function: { arguments: args } }] }),
    );
  });
  pieces.push(chunk({}, turn.toolCalls?.length ? "tool_calls" : "stop"));
  pieces.push(
    sse({
      id: "chatcmpl-fake",
      object: "chat.completion.chunk",
      created: 0,
      model: "fake-model",
      choices: [],
      usage: turn.usage ?? DEFAULT_USAGE,
    }),
    encoder.encode("data: [DONE]\n\n"),
  );
  let index = 0;
  return new ReadableStream({
    async pull(controller) {
      if (turn.chunkDelayMs) await Bun.sleep(turn.chunkDelayMs);
      const next = pieces[index];
      index += 1;
      if (next) controller.enqueue(next);
      else controller.close();
    },
  });
}

export function startFakeOpenAi(): FakeOpenAi {
  const requests: RecordedRequest[] = [];
  const turns: ScriptedTurn[] = [];
  const routes = new Map<string, unknown>();
  const posts = new Map<string, unknown>();
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const parsed =
        request.method === "POST"
          ? BodySchema.safeParse(await request.json().catch(() => ({})))
          : null;
      requests.push({
        method: request.method,
        path: url.pathname,
        headers: Object.fromEntries(request.headers),
        body: parsed?.success ? parsed.data : null,
      });
      if (request.method === "GET") {
        const canned = routes.get(url.pathname);
        return canned === undefined
          ? Response.json({ error: { message: "not found" } }, { status: 404 })
          : Response.json(canned);
      }
      const canned = posts.get(url.pathname.replace(/^\/v1/, ""));
      if (canned !== undefined) return Response.json(canned);
      if (!url.pathname.endsWith("/chat/completions"))
        return Response.json({ error: { message: "not found" } }, { status: 404 });
      const turn = turns.shift();
      if (!turn)
        return Response.json({ error: { message: "no scripted turn left" } }, { status: 500 });
      if ("status" in turn) {
        return Response.json(
          { error: { message: "scripted failure", ...turn.body } },
          { status: turn.status, ...(turn.headers && { headers: turn.headers }) },
        );
      }
      return new Response(streamTurn(turn), { headers: { "content-type": "text/event-stream" } });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    requests,
    script: (...next) => {
      turns.push(...next);
    },
    clearScript: () => turns.splice(0).length,
    route: (path, body) => {
      routes.set(path, body);
    },
    respond: (path, body) => {
      posts.set(path, body);
    },
    stop: () => server.stop(true),
  };
}
