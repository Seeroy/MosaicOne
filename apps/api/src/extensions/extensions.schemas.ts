import { CatalogIdSchema, McpToolKindSchema, SkillSourceSchema } from "@mosaic/extensions";
import { z } from "zod";

// about 10 MB of file once decoded
const MAX_BASE64_CHARS = 14_000_000;

export const AgentSkillSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    license: z.string().nullable(),
    source: SkillSourceSchema,
    enabled: z.boolean(),
    /** the keys the skill declares; their values are never given back */
    fields: z.array(z.object({ name: z.string(), description: z.string(), filled: z.boolean() })),
    files: z.array(z.object({ path: z.string(), size: z.number().int() })),
    installedAt: z.date(),
    updatedAt: z.date(),
  })
  .meta({ id: "AgentSkill" });

const FieldSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  secret: z.boolean(),
  target: z.enum(["header", "env", "arg"]),
});

export const McpServerSchema = z
  .object({
    id: z.uuid(),
    /** the prefix of the names of its tools */
    key: z.string(),
    title: z.string(),
    description: z.string(),
    transport: z.enum(["http", "sse", "stdio"]),
    /** the address, or the command line of a local server */
    address: z.string(),
    registryName: z.string().nullable(),
    version: z.string().nullable(),
    enabled: z.boolean(),
    askBeforeWrite: z.boolean(),
    status: z.enum(["new", "ready", "error", "needs_keys", "needs_auth"]),
    lastError: z.string().nullable(),
    checkedAt: z.date().nullable(),
    /** a check waits or runs in the worker; the status is still the one of the check before */
    checking: z.boolean(),
    /** what the hub itself could not do, as a catalog code */
    problem: z
      .object({
        code: z.string(),
        params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      })
      .nullable(),
    /** signed in through the OAuth of the server */
    authorized: z.boolean(),
    fields: z.array(
      FieldSchema.extend({
        filled: z.boolean(),
        /** null for a secret and for what is not filled in */
        value: z.string().nullable(),
      }),
    ),
    tools: z.array(
      z.object({
        name: z.string(),
        /** the name the agent calls */
        exposed: z.string(),
        description: z.string(),
        kind: McpToolKindSchema,
      }),
    ),
  })
  .meta({ id: "McpServer" });

export const ExtensionListSchema = z
  .object({ skills: z.array(AgentSkillSchema), servers: z.array(McpServerSchema) })
  .meta({ id: "ExtensionList" });

export const SkillCatalogSchema = z
  .object({
    skills: z.array(
      z.object({
        catalog: CatalogIdSchema,
        repository: z.string(),
        name: z.string(),
        description: z.string(),
      }),
    ),
    /** catalogs that did not answer this time */
    unavailable: z.array(CatalogIdSchema),
  })
  .meta({ id: "SkillCatalog" });

export const McpRegistrySchema = z
  .object({
    servers: z.array(
      z.object({
        name: z.string(),
        title: z.string(),
        description: z.string(),
        version: z.string(),
        remote: z
          .object({
            transport: z.enum(["http", "sse"]),
            url: z.string(),
            fields: z.array(FieldSchema),
          })
          .nullable(),
        local: z
          .object({
            runtime: z.enum(["npm", "pypi"]),
            identifier: z.string(),
            version: z.string(),
            fields: z.array(FieldSchema),
          })
          .nullable(),
        /** kinds of packages the hub lists but cannot start */
        other: z.array(z.string()),
      }),
    ),
    nextCursor: z.string().nullable(),
  })
  .meta({ id: "McpRegistryPage" });

export const SearchQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  cursor: z.string().max(300).optional(),
});

export const InstallSkillSchema = z
  .object({
    source: z.discriminatedUnion("kind", [
      SkillSourceSchema.options[0],
      SkillSourceSchema.options[1],
      SkillSourceSchema.options[2].extend({
        /** the .md or .zip file */
        content: z.base64().max(MAX_BASE64_CHARS),
      }),
    ]),
  })
  .meta({ id: "InstallSkillRequest" });

const Changes = z.record(z.string().max(100), z.string().max(4000).nullable());

export const ChangeSkillSchema = z
  .object({
    enabled: z.boolean().optional(),
    /** keys to set by name; null or an empty text removes one */
    values: Changes.optional(),
  })
  .meta({ id: "ChangeSkillRequest" });

export const ChangeServerSchema = z
  .object({
    enabled: z.boolean().optional(),
    askBeforeWrite: z.boolean().optional(),
    title: z.string().trim().min(1).max(100).optional(),
    values: Changes.optional(),
  })
  .meta({ id: "ChangeMcpServerRequest" });

export const AuthorizationSchema = z
  .object({
    /** where the browser goes to sign in; null when nothing has to be done */
    url: z.string().nullable(),
  })
  .meta({ id: "McpAuthorization" });

export const ExtensionJournalSchema = z
  .object({
    calls: z.array(
      z.object({
        id: z.uuid(),
        tool: z.string(),
        status: z.string(),
        /** the arguments, cut short */
        input: z.string(),
        error: z.string().nullable(),
        createdAt: z.date(),
      }),
    ),
  })
  .meta({ id: "ExtensionJournal" });

export const OwnServerListSchema = z
  .object({ allowed: z.boolean(), servers: z.array(McpServerSchema) })
  .meta({ id: "OwnMcpServerList" });
