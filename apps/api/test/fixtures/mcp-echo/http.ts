// a remote MCP server on this machine: it wants a bearer token and can hand one out through OAuth
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { sseEndpoint } from "./sse.ts";
import { echoServer } from "./tools.ts";

export interface FakeRemote {
  url: string;
  /** the same tools over the older SSE transport, behind the same token */
  sseUrl: string;
  /** the token the server takes, typed by the owner or issued by its own sign-in */
  token: string;
  stop(): Promise<void>;
}

export function startFakeRemote(token = "acme-remote-token-000111"): FakeRemote {
  const sse = sseEndpoint();
  const server = Bun.serve({
    port: 0,
    idleTimeout: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const base = url.origin;
      if (url.pathname.startsWith("/.well-known/oauth-protected-resource")) {
        return Response.json({ resource: `${base}/mcp`, authorization_servers: [base] });
      }
      if (url.pathname.startsWith("/.well-known/oauth-authorization-server")) {
        return Response.json({
          issuer: base,
          authorization_endpoint: `${base}/authorize`,
          token_endpoint: `${base}/token`,
          registration_endpoint: `${base}/register`,
          response_types_supported: ["code"],
          code_challenge_methods_supported: ["S256"],
        });
      }
      if (url.pathname === "/register") {
        const asked: unknown = await request.json();
        return Response.json(
          { ...(typeof asked === "object" ? asked : {}), client_id: "acme-client" },
          { status: 201 },
        );
      }
      if (url.pathname === "/token") {
        const form = new URLSearchParams(await request.text());
        return form.get("code") === "acme-code" && form.get("code_verifier")
          ? Response.json({ access_token: token, token_type: "Bearer" })
          : Response.json({ error: "invalid_grant" }, { status: 400 });
      }
      if (!["/mcp", "/sse", "/messages"].includes(url.pathname)) {
        return new Response("not found", { status: 404 });
      }
      if (request.headers.get("authorization") !== `Bearer ${token}`) {
        return new Response("sign in first", { status: 401 });
      }
      if (url.pathname === "/sse") return sse.open();
      if (url.pathname === "/messages") return sse.post(request);
      if (request.method !== "POST") return new Response(null, { status: 405 });
      // without sessions every request gets a server of its own
      const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
      await echoServer().connect(transport);
      return transport.handleRequest(request);
    },
  });
  return {
    url: `http://localhost:${server.port}/mcp`,
    sseUrl: `http://localhost:${server.port}/sse`,
    token,
    stop: () => server.stop(true),
  };
}
