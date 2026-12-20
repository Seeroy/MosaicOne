/** One connection to an MCP server: Streamable HTTP, the older SSE transport or the stdio of a local process */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import {
  type OAuthClientProvider,
  UnauthorizedError,
} from "@modelcontextprotocol/sdk/client/auth.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport, SseError } from "@modelcontextprotocol/sdk/client/sse.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import {
  StreamableHTTPClientTransport,
  StreamableHTTPError,
} from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema, type Tool } from "@modelcontextprotocol/sdk/types.js";
import { cleanEnv } from "./clean-env.ts";
import type { Fetch } from "./fetching.ts";
import { UV_ENV } from "./runtimes.ts";

export type LaunchSpec =
  | {
      kind: "http" | "sse";
      url: string;
      headers: Record<string, string>;
      auth?: OAuthClientProvider | undefined;
    }
  | {
      kind: "stdio";
      command: string;
      args: string[];
      env: Record<string, string>;
      /** the folder that becomes the home of the process, its own for every server */
      folder: string;
      /** where the shared caches of `bun x` and `uvx` live, so a package is downloaded once */
      caches: string;
    };

export type McpTool = Tool;

export interface McpAnswer {
  text: string;
  structured: unknown;
  failed: boolean;
}

export interface McpConnection {
  listTools(): Promise<McpTool[]>;
  call(name: string, input: Record<string, unknown>): Promise<McpAnswer>;
  close(): Promise<void>;
  /** resolves when the connection is gone, whoever ended it */
  lost: Promise<void>;
}

export class McpFailure extends Error {
  override readonly name = "McpFailure";
  constructor(
    message: string,
    readonly authRequired: boolean,
  ) {
    super(message);
  }
}

// the first start of a package downloads it
const CONNECT_TIMEOUT_MS = 90_000;
const CALL_TIMEOUT_MS = 120_000;
const MAX_TOOL_PAGES = 10;
const STDERR_CHARS = 1000;
export const MAX_ERROR_CHARS = 600;

const needsAuth = (error: unknown): boolean =>
  error instanceof UnauthorizedError ||
  ((error instanceof StreamableHTTPError || error instanceof SseError) && error.code === 401);

function failure(error: unknown, stderr = ""): McpFailure {
  const message = error instanceof Error ? error.message : String(error);
  const tail = stderr.trim();
  return new McpFailure(
    `${message}${tail === "" ? "" : `\n${tail}`}`.slice(0, MAX_ERROR_CHARS),
    needsAuth(error),
  );
}

type CallContent = ReturnType<typeof CallToolResultSchema.parse>["content"][number];

function textOf(content: CallContent): string {
  switch (content.type) {
    case "text":
      return content.text;
    case "resource":
      return "text" in content.resource ? content.resource.text : "[a binary resource left out]";
    case "resource_link":
      return content.uri;
    case "image":
    case "audio":
      return `[${content.type} left out]`;
    default:
      return content satisfies never;
  }
}

async function transportFor(spec: LaunchSpec, fetch: Fetch) {
  if (spec.kind !== "stdio") {
    const url = new URL(spec.url);
    // every request of both transports, the event stream included, goes through the guard
    const options = {
      fetch,
      requestInit: { headers: spec.headers },
      ...(spec.auth && { authProvider: spec.auth }),
    };
    return {
      transport:
        spec.kind === "sse"
          ? new SSEClientTransport(url, options)
          : new StreamableHTTPClientTransport(url, options),
      stderr: (): string => "",
    };
  }
  const home = join(spec.folder, "home");
  const tmp = join(spec.folder, "tmp");
  const bunCache = join(spec.caches, "bun-cache");
  const uvCache = join(spec.caches, "uv-cache");
  for (const folder of [home, tmp, bunCache, uvCache]) await mkdir(folder, { recursive: true });
  const transport = new StdioClientTransport({
    // the images carry no other runtime, and the Bun that runs the hub is surely there
    command: spec.command === "bun" ? process.execPath : spec.command,
    args: spec.args,
    // the SDK adds a few variables of this process on its own, each of them is replaced here
    env: cleanEnv(home, tmp, {
      LOGNAME: "mosaic",
      USER: "mosaic",
      SHELL: "/bin/sh",
      TERM: "dumb",
      BUN_INSTALL_CACHE_DIR: bunCache,
      UV_CACHE_DIR: uvCache,
      ...UV_ENV,
      ...spec.env,
    }),
    cwd: home,
    stderr: "pipe",
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk: Buffer) => {
    stderr = `${stderr}${chunk.toString()}`.slice(-STDERR_CHARS);
  });
  return { transport, stderr: (): string => stderr };
}

async function within<Result>(work: Promise<Result>, ms: number): Promise<Result> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The server did not answer in time")), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export async function connectMcp(
  spec: LaunchSpec,
  fetch: Fetch,
  timeoutMs: number = CONNECT_TIMEOUT_MS,
): Promise<McpConnection> {
  const { transport, stderr } = await transportFor(spec, fetch);
  const client = new Client({ name: "mosaicone", version: "1.0.0" });
  const closeQuietly = (): Promise<void> => client.close().catch(() => undefined);
  const lost = new Promise<void>((resolve) => {
    // oxlint-disable-next-line unicorn/prefer-add-event-listener -- the MCP client is not an EventTarget
    client.onclose = resolve;
  });
  try {
    // the SDK does not limit the wait for the first event of an SSE stream
    await within(client.connect(transport, { timeout: timeoutMs }), timeoutMs);
  } catch (error: unknown) {
    await closeQuietly();
    throw failure(error, stderr());
  }
  if (spec.kind === "sse") {
    // a dropped stream would reconnect into a session that was never initialized
    // oxlint-disable-next-line unicorn/prefer-add-event-listener -- the MCP client is not an EventTarget
    client.onerror = (error): void => {
      if (error instanceof SseError) void closeQuietly();
    };
  }
  return {
    lost,
    listTools: async () => {
      const tools: McpTool[] = [];
      let cursor: string | undefined;
      try {
        for (let page = 0; page < MAX_TOOL_PAGES; page += 1) {
          const result = await client.listTools(cursor === undefined ? {} : { cursor }, {
            timeout: CONNECT_TIMEOUT_MS,
          });
          tools.push(...result.tools);
          cursor = result.nextCursor;
          if (cursor === undefined) break;
        }
      } catch (error: unknown) {
        throw failure(error, stderr());
      }
      return tools;
    },
    call: async (name, input) => {
      try {
        const result = CallToolResultSchema.parse(
          await client.callTool({ name, arguments: input }, undefined, {
            timeout: CALL_TIMEOUT_MS,
          }),
        );
        return {
          text: result.content.map(textOf).join("\n"),
          structured: result.structuredContent,
          failed: result.isError === true,
        };
      } catch (error: unknown) {
        throw failure(error, stderr());
      }
    },
    close: () => client.close(),
  };
}
