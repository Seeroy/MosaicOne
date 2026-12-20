import { z } from "zod";
import { FetchAnswerSchema, HookConnectionSchema, HookNameSchema } from "../provider-wire.ts";

const CallContext = z.object({ userId: z.string(), locale: z.string(), timeZone: z.string() });
const Json = z.json();

/** a catalog code travels with the text, so the owner reads an explanation */
const RefusalSchema = z.object({ code: z.string(), params: z.record(z.string(), z.string()) });

/** a `ModuleError` of the module crosses as its code and values, the core reads them against the manifest */
const ModuleErrorWire = z.object({
  code: z.string().max(64),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

/** core to host calls, one JSON body per POST /rpc on the host's unix socket */
export const HostRequestSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ping") }),
  z.object({ type: z.literal("describe") }),
  z.object({
    type: z.enum(["tool.run", "tool.preview", "tool.summary", "tool.undo"]),
    name: z.string(),
    input: z.unknown(),
    context: CallContext.extend({ attachmentPass: z.string().optional() }),
  }),
  z.object({
    type: z.literal("http"),
    request: z.object({
      method: z.string(),
      path: z.string(),
      query: z.record(z.string(), z.string()),
      body: z.unknown(),
      userId: z.string(),
      locale: z.string(),
      timeZone: z.string(),
    }),
  }),
  z.object({
    type: z.literal("brief"),
    request: z.object({
      userId: z.string(),
      edition: z.enum(["morning", "evening"]),
      date: z.string(),
      timeZone: z.string(),
      locale: z.string(),
    }),
  }),
  z.object({
    type: z.literal("expectations"),
    request: z.object({
      userId: z.string(),
      date: z.string(),
      timeZone: z.string(),
      locale: z.string(),
    }),
  }),
  z.object({
    type: z.literal("counter"),
    request: z.object({ userId: z.string(), date: z.string(), timeZone: z.string() }),
  }),
  z.object({
    type: z.literal("data.export"),
    request: z.object({ userId: z.string(), locale: z.string(), timeZone: z.string() }),
  }),
  z.object({
    type: z.literal("shares.describe"),
    kind: z.string(),
    request: z.object({ userId: z.string(), ids: z.array(z.string()).max(500) }),
  }),
  z.object({ type: z.literal("calendar.layers") }),
  z.object({
    type: z.literal("calendar.load"),
    id: z.string(),
    range: z.object({
      userId: z.string(),
      from: z.string(),
      to: z.string(),
      timeZone: z.string(),
      locale: z.string(),
    }),
  }),
  z.object({
    type: z.literal("calendar.change"),
    id: z.string(),
    kind: z.enum(["move", "resize"]),
    change: z.object({
      userId: z.string(),
      itemId: z.string(),
      start: z.string(),
      end: z.string(),
      allDay: z.boolean(),
      timeZone: z.string(),
    }),
  }),
  z.object({
    type: z.literal("calendar.complete"),
    id: z.string(),
    completion: z.object({
      userId: z.string(),
      itemId: z.string(),
      done: z.boolean(),
      timeZone: z.string(),
    }),
  }),
  z.object({
    type: z.literal("view"),
    id: z.string(),
    params: z.unknown(),
    context: CallContext,
  }),
  z.object({
    type: z.literal("command.run"),
    name: z.string(),
    args: z.string(),
    context: CallContext,
  }),
  z.object({
    type: z.literal("automation.run"),
    key: z.string(),
    run: CallContext.extend({ trigger: z.enum(["schedule", "manual"]) }),
  }),
  z.object({
    type: z.literal("knowledge"),
    id: z.string(),
    query: z.object({
      userId: z.string(),
      tag: z.string(),
      words: z.array(z.string()),
      limit: z.number().int(),
    }),
  }),
  z.object({
    type: z.literal("search"),
    id: z.string(),
    query: z.object({ userId: z.string(), query: z.string(), limit: z.number().int() }),
  }),
  z.object({
    type: z.literal("links.resolve"),
    entity: z.string(),
    request: CallContext.extend({ ids: z.array(z.string()) }),
  }),
  z.object({
    type: z.literal("links.search"),
    entity: z.string(),
    request: CallContext.extend({ query: z.string(), limit: z.number().int() }),
  }),
  z.object({
    type: z.enum(["entity.evaluate", "entity.commit"]),
    name: z.string(),
    payload: z.unknown(),
    context: CallContext,
  }),
  z.object({ type: z.literal("entity.check"), name: z.string(), payload: z.unknown() }),
  z.object({
    type: z.literal("event.deliver"),
    eventType: z.string(),
    event: z.object({
      id: z.string(),
      type: z.string(),
      userId: z.string(),
      source: z.string(),
      occurredAt: z.string(),
      payload: z.record(z.string(), Json),
    }),
  }),
  z.object({
    type: z.literal("provider.start"),
    kind: z.string(),
    hook: HookNameSchema,
    connection: HookConnectionSchema,
  }),
  z.object({
    type: z.literal("provider.resume"),
    session: z.string(),
    id: z.string(),
    answer: FetchAnswerSchema,
  }),
  z.object({ type: z.literal("provider.guess"), kind: z.string(), model: z.string() }),
  z.object({
    type: z.literal("provider.billed"),
    kind: z.string(),
    usage: z.record(z.string(), z.unknown()),
  }),
  z.object({
    type: z.literal("export.call"),
    fn: z.string(),
    args: z.unknown(),
    caller: CallContext.extend({ caller: z.string() }),
  }),
]);

export type HostRequest = z.output<typeof HostRequestSchema>;

export const HostReplySchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), result: z.unknown().optional() }),
  z.object({
    ok: z.literal(false),
    error: z.string(),
    refusal: RefusalSchema.optional(),
    moduleError: ModuleErrorWire.optional(),
  }),
]);

export type HostReply = z.output<typeof HostReplySchema>;

/** Widget redraw (ADR-0060), user proof (ADR-0074), share opening (ADR-0079); the core trusts only the signed ticket */
export const CallMarkSchema = z.object({
  widget: z.literal(true).optional(),
  ticket: z.string().max(300).optional(),
  share: z.object({ write: z.boolean(), assistant: z.boolean() }).optional(),
});

/** whom a call of the core into a host works for; the calls about the module itself have nobody */
export function userOfRequest(request: HostRequest): string | undefined {
  switch (request.type) {
    case "tool.run":
    case "tool.preview":
    case "tool.summary":
    case "tool.undo":
    case "view":
    case "command.run":
    case "entity.evaluate":
    case "entity.commit":
      return request.context.userId;
    case "http":
    case "brief":
    case "expectations":
    case "counter":
    case "data.export":
    case "links.resolve":
    case "links.search":
    case "shares.describe":
      return request.request.userId;
    case "calendar.load":
      return request.range.userId;
    case "calendar.change":
      return request.change.userId;
    case "calendar.complete":
      return request.completion.userId;
    case "automation.run":
      return request.run.userId;
    case "knowledge":
    case "search":
      return request.query.userId;
    case "event.deliver":
      return request.event.userId;
    case "export.call":
      return request.caller.userId;
    case "ping":
    case "describe":
    case "calendar.layers":
    case "entity.check":
    case "provider.start":
    case "provider.resume":
    case "provider.guess":
    case "provider.billed":
      return undefined;
    default:
      return request satisfies never;
  }
}

/** host to core calls, shaped like `CoreLink.call`, on the core's unix socket */
export const CoreRequestSchema = z.object({ method: z.string(), params: z.unknown() });

export const CoreReplySchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), result: z.unknown().optional() }),
  // `denied`: the manifest does not grant it; anything else is a failure of the call itself
  z.object({
    ok: z.literal(false),
    error: z.string(),
    denied: z.boolean(),
    refusal: RefusalSchema.optional(),
  }),
]);

export type CoreReply = z.output<typeof CoreReplySchema>;

/** Environment a host is started with; nothing else is passed down (ADR-0009) */
export const HostEnvSchema = z.object({
  MODULE_ID: z.string(),
  MODULE_SLUG: z.string(),
  MODULE_VERSION: z.string(),
  MODULE_ENTRY: z.string(),
  MODULE_DATABASE_URL: z.string(),
  MODULE_SOCKET: z.string(),
  /** the manifest as stored: the host derives the grants it checks locally from it, the core checks them again */
  MODULE_MANIFEST: z.string(),
  MODULE_LOCALES: z.string().optional(),
  /** where the core answers this module's calls, and the secret that proves a call comes from this host */
  MODULE_CORE_SOCKET: z.string().optional(),
  MODULE_CORE_TOKEN: z.string().optional(),
});
