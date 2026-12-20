// the older SSE transport: a stream names where to post, answers come down the stream
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { JSONRPCMessageSchema } from "@modelcontextprotocol/sdk/types.js";
import { echoServer } from "./tools.ts";

export function sseEndpoint(): {
  open(): Promise<Response>;
  post(request: Request): Promise<Response>;
} {
  const sessions = new Map<string, Transport>();
  const encoder = new TextEncoder();
  return {
    async open() {
      const id = crypto.randomUUID();
      let stream: ReadableStreamDefaultController<Uint8Array> | undefined;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          stream = controller;
          controller.enqueue(encoder.encode(`event: endpoint\ndata: /messages?s=${id}\n\n`));
        },
        cancel() {
          sessions.delete(id);
        },
      });
      const transport: Transport = {
        start: async () => undefined,
        send: async (message) => {
          stream?.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify(message)}\n\n`));
        },
        close: async () => undefined,
      };
      sessions.set(id, transport);
      await echoServer().connect(transport);
      return new Response(body, { headers: { "content-type": "text/event-stream" } });
    },
    async post(request) {
      const transport = sessions.get(new URL(request.url).searchParams.get("s") ?? "");
      if (!transport) return new Response("no such session", { status: 404 });
      transport.onmessage?.(JSONRPCMessageSchema.parse(await request.json()));
      return new Response(null, { status: 202 });
    },
  };
}
