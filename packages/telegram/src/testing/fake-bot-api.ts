import { z } from "zod";

/** A local stand-in for api.telegram.org: records every call and answers like the real Bot API would */
export interface RecordedCall {
  method: string;
  /** the bot token the call was made with */
  token: string;
  payload: Record<string, unknown>;
}

/** An error the next calls of a method answer with, the way the real Bot API words them */
export interface InjectedFailure {
  error_code: number;
  description: string;
  parameters?: { retry_after: number };
}

const RichSchema = z.object({ markdown: z.string().optional(), blocks: z.unknown().optional() });

const Node = z.object({
  text: z.unknown().optional(),
  blocks: z.array(z.unknown()).optional(),
  items: z.array(z.unknown()).optional(),
  cells: z.array(z.array(z.unknown())).optional(),
});

/** The words of rich blocks: a line a block, an item and a row of a table, cells apart */
function wordsOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(wordsOf).join("");
  const node = Node.safeParse(value);
  if (!node.success) return "";
  const { text, blocks, items, cells } = node.data;
  if (cells) return cells.map((row) => row.map(wordsOf).join(" ")).join("\n");
  const nested = items ?? blocks;
  return nested ? nested.map(wordsOf).join("\n") : wordsOf(text);
}

/** What a recorded message says, whether it went as text or as a rich message of markdown or blocks */
export function textOf(payload: Record<string, unknown>): string {
  const text = payload["text"];
  if (typeof text === "string") return text;
  const rich = RichSchema.safeParse(payload["rich_message"]);
  if (!rich.success) return "";
  const { markdown, blocks } = rich.data;
  return markdown ?? (Array.isArray(blocks) ? blocks.map(wordsOf).join("\n") : "");
}

export interface FakeBotApi {
  /** pass as `apiRoot` to the bot */
  url: string;
  calls: RecordedCall[];
  /** the next `times` calls of `method` fail with this error, then it answers normally again */
  fail(method: string, failure: InjectedFailure, times?: number): void;
  /** every call of `method` fails until `allow`; `clear` keeps it, for a client that never supports the method */
  refuse(method: string, failure: InjectedFailure): void;
  allow(method: string): void;
  /** as when the owner turns topics on for the private chat in @BotFather, or off again */
  topics(enabled: boolean): void;
  /** a file the bot may download: `getFile` finds it by id and `/file/bot<token>/<path>` serves its bytes */
  addFile(fileId: string, bytes: Uint8Array): void;
  /** gives a person a profile photo (a file added with `addFile`); null takes it away, as privacy settings do */
  setProfilePhoto(userId: number, fileId: string | null): void;
  /** forgets the recorded calls and any injected failures */
  clear(): void;
  /** calls of one method, in order */
  of(method: string): RecordedCall[];
  /** every new message with words, plain or rich, in order */
  messages(): RecordedCall[];
  stop(): Promise<void>;
}

export const FAKE_BOT_INFO = {
  id: 999_001,
  is_bot: true,
  first_name: "MosaicOne",
  username: "mosaic_test_bot",
  can_join_groups: false,
  can_read_all_group_messages: false,
  supports_guest_queries: false,
  supports_inline_queries: false,
  needs_inline_query_location: false,
  can_connect_to_business: false,
  has_main_web_app: false,
  has_topics_enabled: false,
  allows_users_to_create_topics: false,
  has_topic_sidebar: false,
  can_manage_bots: false,
  supports_join_request_queries: false,
} as const;

const PayloadSchema = z.record(z.string(), z.unknown());

const METHOD = /^\/bot([^/]+)\/(\w+)$/;
const FILE = /^\/file\/bot[^/]+\/(.+)$/;

/** JSON, or the multipart form an upload comes as: a file is recorded as its size */
async function bodyOf(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("multipart/")) return request.json();
  const form = await request.formData();
  const entries: Array<[string, unknown]> = [];
  form.forEach((value, key) => {
    entries.push([key, typeof value === "string" ? value : { size: value.size }]);
  });
  return Object.fromEntries(entries);
}

export function startFakeBotApi(): FakeBotApi {
  const calls: RecordedCall[] = [];
  const failures = new Map<string, { failure: InjectedFailure; left: number }>();
  const refusals = new Map<string, InjectedFailure>();
  let nextMessageId = 100;
  let nextThreadId = 5000;
  let topicsEnabled = false;
  const files = new Map<string, Uint8Array>();
  const profilePhotos = new Map<number, string>();
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const served = FILE.exec(new URL(request.url).pathname)?.[1];
      if (served !== undefined) {
        const bytes = files.get(served);
        return bytes ? new Response(bytes) : new Response("not found", { status: 404 });
      }
      const [, token = "", method] = METHOD.exec(new URL(request.url).pathname) ?? [];
      if (!method)
        return Response.json(
          { ok: false, error_code: 404, description: "Not Found" },
          { status: 404 },
        );
      const parsed = PayloadSchema.safeParse(await bodyOf(request).catch(() => ({})));
      const payload = parsed.success ? parsed.data : {};
      calls.push({ method, token: decodeURIComponent(token), payload });
      const refusal = refusals.get(method);
      if (refusal) return Response.json({ ok: false, ...refusal }, { status: refusal.error_code });
      const injected = failures.get(method);
      if (injected && injected.left > 0) {
        injected.left -= 1;
        return Response.json(
          { ok: false, ...injected.failure },
          { status: injected.failure.error_code },
        );
      }
      if (method === "getMe")
        return Response.json({
          ok: true,
          result: { ...FAKE_BOT_INFO, has_topics_enabled: topicsEnabled },
        });
      if (method === "createForumTopic") {
        nextThreadId += 1;
        return Response.json({
          ok: true,
          result: { message_thread_id: nextThreadId, name: payload["name"], icon_color: 7322096 },
        });
      }
      if (
        method === "sendMessage" ||
        method === "editMessageText" ||
        method === "sendWidget" ||
        method === "sendVoice" ||
        method === "sendPhoto" ||
        method === "sendDocument" ||
        method === "sendRichMessage"
      ) {
        nextMessageId += 1;
        return Response.json({
          ok: true,
          result: {
            message_id: nextMessageId,
            date: Math.floor(Date.now() / 1000),
            chat: { id: payload["chat_id"] ?? 0, type: "private" },
            ...(payload["rich_message"] === undefined
              ? { text: payload["text"] }
              : { rich_message: { blocks: [] } }),
          },
        });
      }
      if (method === "getFile") {
        const id = String(payload["file_id"]);
        const bytes = files.get(`files/${id}`);
        // the real Bot API says exactly this for anything over 20 MB
        if (!bytes)
          return Response.json(
            { ok: false, error_code: 400, description: "Bad Request: file is too big" },
            { status: 400 },
          );
        return Response.json({
          ok: true,
          result: {
            file_id: id,
            file_unique_id: `u${id}`,
            file_size: bytes.byteLength,
            file_path: `files/${id}`,
          },
        });
      }
      if (method === "getWebhookInfo")
        return Response.json({
          ok: true,
          result: { url: "", has_custom_certificate: false, pending_update_count: 0 },
        });
      if (method === "getUserProfilePhotos") {
        const photoId = profilePhotos.get(Number(payload["user_id"]));
        const photos = photoId
          ? [[{ file_id: photoId, file_unique_id: `u${photoId}`, width: 160, height: 160 }]]
          : [];
        return Response.json({ ok: true, result: { total_count: photos.length, photos } });
      }
      return Response.json({ ok: true, result: true });
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    calls,
    fail: (method, failure, times = 1) => {
      failures.set(method, { failure, left: times });
    },
    refuse: (method, failure) => {
      refusals.set(method, failure);
    },
    allow: (method) => {
      refusals.delete(method);
    },
    topics: (enabled) => {
      topicsEnabled = enabled;
    },
    addFile: (fileId, bytes) => {
      files.set(`files/${fileId}`, bytes);
    },
    setProfilePhoto: (userId, fileId) => {
      if (fileId === null) profilePhotos.delete(userId);
      else profilePhotos.set(userId, fileId);
    },
    clear: () => {
      calls.length = 0;
      failures.clear();
    },
    of: (method) => calls.filter((call) => call.method === method),
    messages: () =>
      calls.filter((call) => call.method === "sendMessage" || call.method === "sendRichMessage"),
    stop: () => server.stop(true),
  };
}
