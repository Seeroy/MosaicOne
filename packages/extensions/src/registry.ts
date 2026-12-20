/** The official MCP Registry (API v0.1): queried on demand and cached briefly, never mirrored (ADR-0030) */
import { AppError } from "@mosaic/core";
import { z } from "zod";
import { ExtensionErrors } from "./errors.ts";
import { downloadJson, type Fetch } from "./fetching.ts";
import type { ServerField } from "./fields.ts";

const REGISTRY = "https://registry.modelcontextprotocol.io";
const OFFICIAL = "io.modelcontextprotocol.registry/official";
const CACHE_MS = 5 * 60 * 1000;
const MAX_CACHED = 100;
const MAX_BYTES = 4 * 1024 * 1024;
const NPM_NAME = /^(?:@[a-z0-9~][a-z0-9._~-]*\/)?[a-z0-9~][a-z0-9._~-]*$/;
const NPM_VERSION = /^[0-9A-Za-z][0-9A-Za-z.+-]*$/;
const PYPI_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/;
// one exact version of PEP 440, so no range and no "latest"
const PYPI_VERSION = /^[0-9][0-9A-Za-z.+!-]*$/;
// npm first: the hub runs it with the Bun it already is
const RUNNABLE = [
  { runtime: "npm", name: NPM_NAME, version: NPM_VERSION },
  { runtime: "pypi", name: PYPI_NAME, version: PYPI_VERSION },
] as const;

const Input = z.looseObject({
  name: z.string().optional(),
  description: z.string().optional(),
  isRequired: z.boolean().optional(),
  isSecret: z.boolean().optional(),
  default: z.string().optional(),
  value: z.string().optional(),
});

const Argument = Input.extend({
  type: z.string().optional(),
  valueHint: z.string().optional(),
});

const Remote = z.looseObject({
  type: z.string(),
  url: z.string(),
  headers: z.array(Input).optional(),
});

const Package = z.looseObject({
  registryType: z.string(),
  identifier: z.string(),
  version: z.string().optional(),
  transport: z.looseObject({ type: z.string() }).optional(),
  packageArguments: z.array(Argument).optional(),
  environmentVariables: z.array(Input).optional(),
});

const Item = z.looseObject({
  server: z.looseObject({
    name: z.string(),
    title: z.string().optional(),
    description: z.string().optional(),
    version: z.string(),
    remotes: z.array(Remote).optional(),
    packages: z.array(Package).optional(),
  }),
  _meta: z
    .looseObject({
      [OFFICIAL]: z
        .looseObject({ status: z.string().optional(), isLatest: z.boolean().optional() })
        .optional(),
    })
    .optional(),
});

const Page = z.looseObject({
  servers: z.array(z.unknown()),
  metadata: z.looseObject({ nextCursor: z.string().optional() }).optional(),
});

export interface RegistryServer {
  name: string;
  title: string;
  description: string;
  version: string;
  /** reachable over Streamable HTTP, or only over the older SSE transport */
  remote: { transport: "http" | "sse"; url: string; fields: ServerField[] } | null;
  /** a package the hub can start: npm with Bun, PyPI with uv */
  local: {
    runtime: "npm" | "pypi";
    identifier: string;
    version: string;
    args: string[];
    fields: ServerField[];
  } | null;
  /** kinds of packages the hub only lists: it carries no runtime for them */
  other: string[];
}

export interface RegistryPage {
  servers: RegistryServer[];
  nextCursor: string | null;
}

const unique = (fields: ServerField[]): ServerField[] => [
  ...new Map(fields.map((field) => [field.name, field])).values(),
];

const hasPlaceholder = (value: string): boolean => /\{[^}]*\}/.test(value);

function headerField(header: z.output<typeof Input>): ServerField[] {
  if (!header.name) return [];
  const base = {
    name: header.name,
    description: header.description ?? "",
    required: header.isRequired === true,
    secret: header.isSecret === true,
    target: "header" as const,
  };
  if (header.value !== undefined) {
    return [
      hasPlaceholder(header.value)
        ? { ...base, required: true, template: header.value }
        : { ...base, secret: false, default: header.value },
    ];
  }
  return [{ ...base, ...(header.default !== undefined && { default: header.default }) }];
}

function envField(variable: z.output<typeof Input>): ServerField[] {
  if (!variable.name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(variable.name)) return [];
  const fallback = variable.value ?? variable.default;
  return [
    {
      name: variable.name,
      description: variable.description ?? "",
      required: variable.isRequired === true,
      secret: variable.isSecret === true,
      target: "env",
      ...(fallback !== undefined && !hasPlaceholder(fallback) && { default: fallback }),
    },
  ];
}

function argumentsPlan(list: ReadonlyArray<z.output<typeof Argument>>): {
  args: string[];
  fields: ServerField[];
} {
  const args: string[] = [];
  const fields: ServerField[] = [];
  for (const [index, argument] of list.entries()) {
    const flag = argument.type === "named" ? argument.name : undefined;
    if (argument.value !== undefined && !hasPlaceholder(argument.value)) {
      args.push(...(flag ? [flag, argument.value] : [argument.value]));
      continue;
    }
    fields.push({
      name: flag ?? argument.valueHint ?? argument.name ?? `argument-${index + 1}`,
      description: argument.description ?? "",
      required: argument.isRequired === true,
      secret: argument.isSecret === true,
      target: "arg",
      ...(flag !== undefined && { flag }),
      ...(argument.default !== undefined && { default: argument.default }),
    });
  }
  return { args, fields };
}

function remoteOf(remotes: ReadonlyArray<z.output<typeof Remote>>): RegistryServer["remote"] {
  // an address with variables in it cannot be filled in here
  const usable = remotes.filter((candidate) => !hasPlaceholder(candidate.url));
  const streamable = usable.find((candidate) => candidate.type === "streamable-http");
  const remote = streamable ?? usable.find((candidate) => candidate.type === "sse");
  if (!remote) return null;
  return {
    transport: streamable ? "http" : "sse",
    url: remote.url,
    fields: unique((remote.headers ?? []).flatMap(headerField)),
  };
}

function localOf(
  packages: ReadonlyArray<z.output<typeof Package>>,
  serverVersion: string,
): RegistryServer["local"] {
  for (const kind of RUNNABLE) {
    for (const found of packages) {
      const version = found.version ?? serverVersion;
      if (found.registryType !== kind.runtime) continue;
      if ((found.transport?.type ?? "stdio") !== "stdio") continue;
      // both end up on a command line, so neither may look like an option or a path
      if (!kind.name.test(found.identifier) || !kind.version.test(version)) continue;
      const { args, fields } = argumentsPlan(found.packageArguments ?? []);
      return {
        runtime: kind.runtime,
        identifier: found.identifier,
        version,
        args,
        fields: unique([...(found.environmentVariables ?? []).flatMap(envField), ...fields]),
      };
    }
  }
  return null;
}

/** an unreadable entry is skipped so it does not break the search */
export function parseRegistryPage(body: unknown): RegistryPage {
  const page = Page.parse(body);
  const servers = page.servers.flatMap((raw) => {
    const item = Item.safeParse(raw);
    if (!item.success) return [];
    const { server, _meta: extensions } = item.data;
    const meta = extensions?.[OFFICIAL];
    if (meta?.status !== "active" || meta.isLatest !== true) return [];
    const local = localOf(server.packages ?? [], server.version);
    return [
      {
        name: server.name,
        title: server.title ?? server.name,
        description: (server.description ?? "").slice(0, 600),
        version: server.version,
        remote: remoteOf(server.remotes ?? []),
        local,
        other: [
          ...new Set(
            (server.packages ?? [])
              .map((found) => found.registryType)
              .filter((kind) => kind !== "npm" && kind !== "pypi"),
          ),
        ],
      },
    ];
  });
  return { servers, nextCursor: page.metadata?.nextCursor ?? null };
}

export class McpRegistry {
  private readonly cache = new Map<string, { at: number; page: RegistryPage }>();

  constructor(
    private readonly fetch: Fetch,
    private readonly baseUrl: string = REGISTRY,
  ) {}

  async search(query: string, cursor?: string, limit = 30): Promise<RegistryPage> {
    const url = new URL("/v0.1/servers", this.baseUrl);
    if (query !== "") url.searchParams.set("search", query);
    url.searchParams.set("limit", String(limit));
    if (cursor !== undefined) url.searchParams.set("cursor", cursor);
    const cached = this.cache.get(url.href);
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.page;
    let page: RegistryPage;
    try {
      page = parseRegistryPage(await downloadJson(this.fetch, url, MAX_BYTES));
    } catch (error: unknown) {
      throw new AppError(ExtensionErrors.MCP_REGISTRY_UNAVAILABLE, {
        detail: error instanceof Error ? error.message.slice(0, 300) : "The request failed",
      });
    }
    if (this.cache.size >= MAX_CACHED) this.cache.clear();
    this.cache.set(url.href, { at: Date.now(), page });
    return page;
  }

  /** The latest entry of exactly this name */
  async find(name: string): Promise<RegistryServer | undefined> {
    return (await this.search(name, undefined, 100)).servers.find((server) => server.name === name);
  }
}
