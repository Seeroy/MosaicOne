/** A local server speaking the Anthropic Messages API for tests: scripted turns, recorded requests, canned models */
import { z } from "zod";
import type { RecordedRequest } from "./fake-openai.ts";

export interface MessagesToolUse {
  id: string;
  name: string;
  /** a JSON object or a raw string, to test broken arguments */
  input: Record<string, unknown> | string;
}

export type MessagesTurn =
  | {
      thinking?: { text: string; signature: string };
      redacted?: string;
      text?: string;
      toolUses?: MessagesToolUse[];
      stopReason?: string;
      stopDetails?: Record<string, unknown>;
      /** counts of the opening event; `output_tokens` is repeated by the closing one */
      usage?: Record<string, unknown>;
      /** an `error` event in place of the end of the answer */
      error?: { type: string; message: string };
      /** the connection closes before the end of the answer */
      cut?: boolean;
      /** delay between events, to test stopping a run */
      eventDelayMs?: number;
    }
  | {
      status: number;
      type?: string;
      message?: string;
      errorCode?: string;
      headers?: Record<string, string>;
    };

export interface FakeMessages {
  /** pass as baseUrl */
  url: string;
  requests: RecordedRequest[];
  /** the bodies of the chat requests alone */
  asked(): Array<Record<string, unknown>>;
  script(...turns: MessagesTurn[]): void;
  /** forgets the queued answers and says how many were never asked for */
  clearScript(): number;
  /** the models of `GET /v1/models`; a model not named there is unknown to `GET /v1/models/{id}` */
  models(list: Array<Record<string, unknown> & { id: string }>): void;
  stop(): Promise<void>;
}

const DEFAULT_USAGE = { input_tokens: 10, output_tokens: 5 };
const encoder = new TextEncoder();
const BodySchema = z.record(z.string(), z.unknown());

const event = (type: string, payload: Record<string, unknown> = {}): Uint8Array =>
  encoder.encode(`event: ${type}\ndata: ${JSON.stringify({ type, ...payload })}\n\n`);

const piecesOf = (text: string): string[] => text.match(/.{1,6}/gs) ?? [];

interface Block {
  start: Record<string, unknown>;
  deltas: Array<Record<string, unknown>>;
}

function blocksOf(turn: Extract<MessagesTurn, { text?: string }>): Block[] {
  const blocks: Block[] = [];
  if (turn.thinking) {
    blocks.push({
      start: { type: "thinking", thinking: "", signature: "" },
      deltas: [
        ...piecesOf(turn.thinking.text).map((thinking) => ({ type: "thinking_delta", thinking })),
        { type: "signature_delta", signature: turn.thinking.signature },
      ],
    });
  }
  if (turn.redacted) {
    blocks.push({ start: { type: "redacted_thinking", data: turn.redacted }, deltas: [] });
  }
  if (turn.text !== undefined) {
    blocks.push({
      start: { type: "text", text: "" },
      deltas: piecesOf(turn.text).map((text) => ({ type: "text_delta", text })),
    });
  }
  for (const use of turn.toolUses ?? []) {
    const json = typeof use.input === "string" ? use.input : JSON.stringify(use.input);
    blocks.push({
      start: { type: "tool_use", id: use.id, name: use.name, input: {} },
      deltas: piecesOf(json).map((partial) => ({
        type: "input_json_delta",
        partial_json: partial,
      })),
    });
  }
  return blocks;
}

function eventsOf(turn: Extract<MessagesTurn, { text?: string }>): Uint8Array[] {
  const usage = { ...DEFAULT_USAGE, ...turn.usage };
  const events = [
    event("message_start", {
      message: {
        id: "msg_fake",
        type: "message",
        role: "assistant",
        model: "fake-model",
        content: [],
        stop_reason: null,
        usage: { ...usage, output_tokens: 1 },
      },
    }),
    event("ping"),
  ];
  blocksOf(turn).forEach((block, index) => {
    events.push(event("content_block_start", { index, content_block: block.start }));
    for (const delta of block.deltas) events.push(event("content_block_delta", { index, delta }));
    events.push(event("content_block_stop", { index }));
  });
  if (turn.error) return [...events, event("error", { error: turn.error })];
  if (turn.cut) return events;
  const fallback = turn.toolUses?.length ? "tool_use" : "end_turn";
  return [
    ...events,
    event("message_delta", {
      delta: {
        stop_reason: turn.stopReason ?? fallback,
        stop_sequence: null,
        ...(turn.stopDetails && { stop_details: turn.stopDetails }),
      },
      // the closing event of the real API leaves the input counts null when it has nothing to change
      usage: { ...usage, input_tokens: null },
    }),
    event("message_stop"),
  ];
}

function streamOf(turn: Extract<MessagesTurn, { text?: string }>): ReadableStream<Uint8Array> {
  const events = eventsOf(turn);
  let index = 0;
  return new ReadableStream({
    async pull(controller) {
      if (turn.eventDelayMs) await Bun.sleep(turn.eventDelayMs);
      const next = events[index];
      index += 1;
      if (next) controller.enqueue(next);
      else controller.close();
    },
  });
}

const failure = (
  status: number,
  type: string,
  message: string,
  extra: { errorCode?: string | undefined; headers?: Record<string, string> | undefined } = {},
): Response =>
  Response.json(
    {
      type: "error",
      error: {
        type,
        message,
        ...(extra.errorCode && { details: { error_code: extra.errorCode } }),
      },
      request_id: "req_fake",
    },
    { status, ...(extra.headers && { headers: extra.headers }) },
  );

export function startFakeMessages(): FakeMessages {
  const requests: RecordedRequest[] = [];
  const turns: MessagesTurn[] = [];
  let listed: Array<Record<string, unknown> & { id: string }> = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const parsed =
        request.method === "POST"
          ? BodySchema.safeParse(await request.json().catch(() => ({})))
          : null;
      requests.push({
        method: request.method,
        path: pathname,
        headers: Object.fromEntries(request.headers),
        body: parsed?.success ? parsed.data : null,
      });
      if (request.method === "GET") {
        if (pathname === "/v1/models") return Response.json({ data: listed, has_more: false });
        const found = listed.find((model) => pathname === `/v1/models/${model.id}`);
        return found ? Response.json(found) : failure(404, "not_found_error", "no such model");
      }
      if (pathname !== "/v1/messages") return failure(404, "not_found_error", "not found");
      const turn = turns.shift();
      if (!turn) return failure(500, "api_error", "no scripted turn left");
      if ("status" in turn) {
        return failure(turn.status, turn.type ?? "api_error", turn.message ?? "scripted failure", {
          errorCode: turn.errorCode,
          headers: turn.headers,
        });
      }
      return new Response(streamOf(turn), { headers: { "content-type": "text/event-stream" } });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    requests,
    asked: () =>
      requests.flatMap((request) =>
        request.method === "POST" ? [BodySchema.parse(request.body)] : [],
      ),
    script: (...next) => {
      turns.push(...next);
    },
    clearScript: () => turns.splice(0).length,
    models: (list) => {
      listed = list;
    },
    stop: () => server.stop(true),
  };
}
