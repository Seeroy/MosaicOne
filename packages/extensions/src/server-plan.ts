/** What is about to be connected, worked out before anything is stored: the card and the connection use the same */
import { AppError, CommonErrors } from "@mosaic/core";
import { z } from "zod";
import { ExtensionErrors } from "./errors.ts";
import type { ServerField, Values } from "./fields.ts";
import type { McpRegistry, RegistryServer } from "./registry.ts";

const Name = z.string().trim().min(1).max(100);
const Pair = z.object({ name: Name, value: z.string().max(4000) });

export const ServerSourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("registry"),
    name: z.string().min(1).max(200),
    /** left out: the remote address when there is one */
    mode: z.enum(["remote", "local"]).optional(),
  }),
  z.object({
    kind: z.literal("url"),
    url: z.url({ protocol: /^https?$/ }).max(500),
    /** left out: Streamable HTTP */
    transport: z.enum(["http", "sse"]).optional(),
    title: Name.optional(),
    headers: z.array(Pair).max(20).optional(),
  }),
  z.object({
    kind: z.literal("command"),
    title: Name,
    command: z.string().trim().min(1).max(200),
    args: z.array(z.string().max(1000)).max(50).optional(),
    env: z
      .array(Pair.extend({ name: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,99}$/) }))
      .max(30)
      .optional(),
  }),
]);
export type ServerSource = z.output<typeof ServerSourceSchema>;

export interface ServerPlan {
  title: string;
  description: string;
  transport: "http" | "sse" | "stdio";
  url: string | null;
  command: string | null;
  args: string[];
  fields: ServerField[];
  registryName: string | null;
  version: string | null;
  /** values that came with the source itself, such as headers typed by hand */
  values: Values;
}

function packageCommand(local: NonNullable<RegistryServer["local"]>): {
  command: string;
  args: string[];
} {
  const pinned = `${local.identifier}@${local.version}`;
  switch (local.runtime) {
    case "npm":
      // Bun runs the package whatever its shebang says: the images carry no Node
      return { command: "bun", args: ["x", "--bun", pinned, ...local.args] };
    case "pypi":
      return { command: "uvx", args: [pinned, ...local.args] };
    default:
      return local.runtime satisfies never;
  }
}

export function registryPlan(entry: RegistryServer, mode?: "remote" | "local"): ServerPlan {
  const chosen = mode ?? (entry.remote ? "remote" : "local");
  const base = {
    title: entry.title.slice(0, 100),
    description: entry.description,
    registryName: entry.name,
    values: {},
  };
  if (chosen === "remote" && entry.remote) {
    return {
      ...base,
      transport: entry.remote.transport,
      url: entry.remote.url,
      command: null,
      args: [],
      fields: entry.remote.fields,
      version: entry.version,
    };
  }
  if (chosen === "local" && entry.local) {
    return {
      ...base,
      transport: "stdio",
      url: null,
      ...packageCommand(entry.local),
      fields: entry.local.fields,
      version: entry.local.version,
    };
  }
  const other = entry.other.length > 0 ? ` (it comes as ${entry.other.join(", ")})` : "";
  throw new AppError(ExtensionErrors.MCP_NOT_RUNNABLE, {
    detail: `${entry.name} has no ${chosen === "remote" ? "remote address" : "npm or PyPI package"}${other}`,
  });
}

const typed = (
  pairs: ReadonlyArray<{ name: string; value: string }>,
  target: "header" | "env",
): { fields: ServerField[]; values: Values } => ({
  fields: pairs.map(({ name }) => ({
    name,
    description: "",
    required: false,
    secret: true,
    target,
  })),
  values: Object.fromEntries(
    pairs.filter(({ value }) => value !== "").map(({ name, value }) => [name, value]),
  ),
});

export async function planOf(source: ServerSource, registry: McpRegistry): Promise<ServerPlan> {
  switch (source.kind) {
    case "registry": {
      const entry = await registry.find(source.name);
      if (!entry) {
        throw new AppError(CommonErrors.NOT_FOUND, {
          detail: `The registry has no active server called ${source.name}`,
        });
      }
      return registryPlan(entry, source.mode);
    }
    case "url":
      return {
        title: source.title ?? new URL(source.url).hostname,
        description: "",
        transport: source.transport ?? "http",
        url: source.url,
        command: null,
        args: [],
        registryName: null,
        version: null,
        ...typed(source.headers ?? [], "header"),
      };
    case "command":
      return {
        title: source.title,
        description: "",
        transport: "stdio",
        url: null,
        command: source.command,
        args: source.args ?? [],
        registryName: null,
        version: null,
        ...typed(source.env ?? [], "env"),
      };
    default:
      return source satisfies never;
  }
}

const quoted = (part: string): string =>
  /^[A-Za-z0-9_@%+=:,./-]+$/.test(part) ? part : `'${part.replaceAll("'", `'\\''`)}'`;

/** A command the way a shell would read it, so that the owner sees where one argument ends */
export const commandLine = (parts: readonly string[]): string => parts.map(quoted).join(" ");
