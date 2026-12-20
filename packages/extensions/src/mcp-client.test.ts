import { describe, expect, test } from "bun:test";
import type { Fetch } from "./fetching.ts";
import { connectMcp } from "./mcp-client.ts";

const stream = (): Response =>
  new Response(new ReadableStream<Uint8Array>({ start: () => undefined }), {
    headers: { "content-type": "text/event-stream" },
  });

const refusing: Fetch = async () => {
  throw new Error("Endpoint rejected: Local and private addresses are not allowed");
};

describe("the older SSE transport", () => {
  test("opens its stream through the fetch it was given and stops waiting for a silent server", async () => {
    const asked: string[] = [];
    const guarded: Fetch = async (input) => {
      asked.push(String(input instanceof Request ? input.url : input));
      return stream();
    };
    await expect(
      connectMcp({ kind: "sse", url: "https://mcp.acme.test/sse", headers: {} }, guarded, 200),
    ).rejects.toMatchObject({ name: "McpFailure", authRequired: false });
    expect(asked).toEqual(["https://mcp.acme.test/sse"]);
  });

  test("a refusal by the guard is the failure of the connection", async () => {
    await expect(
      connectMcp({ kind: "sse", url: "https://mcp.acme.test/sse", headers: {} }, refusing, 2000),
    ).rejects.toMatchObject({ name: "McpFailure" });
  });
});
