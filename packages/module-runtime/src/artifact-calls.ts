import { MAX_ARTIFACT_BYTES } from "@mosaic/artifacts";
import type { ModuleArtifact, ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { CoreServices } from "./gateway-services.ts";
import type { ModuleGrants } from "./grants.ts";
import type { ArtifactsSink } from "./ctx/options.ts";
import { ModuleGrantErrors, type OwnerGrantReader } from "./owner-grants.ts";
import { PermissionDenied } from "./permission-denied.ts";

// the same library over RPC, only after the owner allowed it

const Kind = z.enum([
  "document",
  "html",
  "code",
  "table",
  "diagram",
  "image",
  "audio",
  "pdf",
  "file",
]);

// bytes cross the socket as base64, a third bigger than they are
const Content = z.union([
  z.strictObject({ text: z.string().max(MAX_ARTIFACT_BYTES) }),
  z.strictObject({ base64: z.base64().max(Math.ceil((MAX_ARTIFACT_BYTES * 4) / 3) + 8) }),
]);

const UserId = z.uuid();
const Id = z.uuid();
const Title = z.string().trim().min(1).max(300);
const Note = z.string().max(500).optional();

export const ARTIFACT_PARAMS = {
  create: z.object({
    userId: UserId,
    kind: Kind,
    title: Title,
    content: Content,
    mime: z.string().max(120).optional(),
    language: z.string().max(40).optional(),
    tags: z.array(z.string().max(60)).max(20).optional(),
    sourceRef: z.string().max(200).optional(),
    note: Note,
  }),
  update: z.object({
    userId: UserId,
    id: Id,
    content: Content,
    title: Title.optional(),
    note: Note,
  }),
  get: z.object({ userId: UserId, id: Id }),
  list: z.object({
    userId: UserId,
    kind: Kind.optional(),
    limit: z.number().int().min(1).max(200).optional(),
  }),
};

type WireContent = z.output<typeof Content>;

const toWireContent = (content: string | Uint8Array): WireContent =>
  typeof content === "string"
    ? { text: content }
    : { base64: Buffer.from(content).toString("base64") };

const fromWireContent = (content: WireContent): string | Uint8Array =>
  "text" in content ? content.text : new Uint8Array(Buffer.from(content.base64, "base64"));

export interface ArtifactCallDeps {
  grants: ModuleGrants;
  sink: ArtifactsSink | undefined;
  ownerGrants: OwnerGrantReader | undefined;
  audit: CoreServices["audit"];
}

interface Done<Result> {
  result: Result;
  artifact?: ModuleArtifact | undefined;
  /** the call went through but reached nothing: an id that is not an artifact of this module */
  missed?: string | undefined;
}

async function allowed({ grants, sink, ownerGrants }: ArtifactCallDeps): Promise<ArtifactsSink> {
  if (!grants.permissions.artifacts) {
    throw new PermissionDenied(`${grants.slug} has no permissions.artifacts`);
  }
  // no reader means nobody can say the owner agreed, so the answer is no
  if (!ownerGrants || !(await ownerGrants(grants.slug, "artifacts"))) {
    throw new PermissionDenied(
      `${grants.slug} needs the owner's permission for artifacts: Settings, Modules`,
      {
        code: ModuleGrantErrors.MODULE_GRANT_REQUIRED,
        params: { module: grants.slug, grant: "artifacts" },
      },
    );
  }
  if (!sink) {
    throw new PermissionDenied(`${grants.slug}: artifacts are not available in this process`);
  }
  return sink;
}

/** Checks the rights, runs the call and writes the audit line, for a refusal and a failure as well */
async function audited<Result>(
  deps: ArtifactCallDeps,
  call: { userId: string; action: string; id?: string | undefined },
  work: (sink: ArtifactsSink) => Promise<Done<Result>>,
): Promise<Result> {
  const record = (done: {
    artifact?: ModuleArtifact | undefined;
    error?: string | undefined;
  }): Promise<void> =>
    deps.audit.access(deps.grants, {
      userId: call.userId,
      action: `artifacts.${call.action}`,
      resourceType: "artifact",
      resourceId: done.artifact?.id ?? call.id,
      resourceName: done.artifact?.title,
      error: done.error,
    });
  let done: Done<Result>;
  try {
    done = await work(await allowed(deps));
  } catch (error: unknown) {
    await record({ error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
  await record({ artifact: done.artifact, error: done.missed });
  return done.result;
}

const written = (artifact: ModuleArtifact): Done<ModuleArtifact> => ({
  result: artifact,
  artifact,
});

export const ARTIFACT_CALLS = {
  create: (
    deps: ArtifactCallDeps,
    { content, ...input }: z.output<(typeof ARTIFACT_PARAMS)["create"]>,
  ): Promise<ModuleArtifact> =>
    audited(deps, { userId: input.userId, action: "create" }, async (sink) =>
      written(await sink.create(deps.grants.slug, { ...input, content: fromWireContent(content) })),
    ),
  update: (
    deps: ArtifactCallDeps,
    { userId, id, content, ...change }: z.output<(typeof ARTIFACT_PARAMS)["update"]>,
  ): Promise<ModuleArtifact> =>
    audited(deps, { userId, action: "update", id }, async (sink) =>
      written(
        await sink.update(deps.grants.slug, userId, id, {
          ...change,
          content: fromWireContent(content),
        }),
      ),
    ),
  get: (deps: ArtifactCallDeps, { userId, id }: z.output<(typeof ARTIFACT_PARAMS)["get"]>) =>
    audited(deps, { userId, action: "get", id }, async (sink) => {
      const found = await sink.get(deps.grants.slug, userId, id);
      return {
        result: found,
        artifact: found ?? undefined,
        missed: found ? undefined : "not an artifact of this module",
      };
    }),
  list: (
    deps: ArtifactCallDeps,
    { userId, ...filters }: z.output<(typeof ARTIFACT_PARAMS)["list"]>,
  ) =>
    audited(deps, { userId, action: "list" }, async (sink) => ({
      result: await sink.list(deps.grants.slug, userId, filters),
    })),
};

const Artifact = z.object({ id: z.string(), title: z.string(), kind: Kind, version: z.number() });

/** the core decides by the manifest and the owner's grant */
export function remoteArtifacts(
  call: (method: `artifacts.${keyof typeof ARTIFACT_CALLS}`, params: unknown) => Promise<unknown>,
): ModuleCtx["artifacts"] {
  return {
    async create({ content, ...input }) {
      return Artifact.parse(
        await call("artifacts.create", { ...input, content: toWireContent(content) }),
      );
    },
    async update(userId, id, { content, ...change }) {
      return Artifact.parse(
        await call("artifacts.update", { ...change, userId, id, content: toWireContent(content) }),
      );
    },
    async get(userId, id) {
      return Artifact.extend({ text: z.string().nullable() })
        .nullable()
        .parse(await call("artifacts.get", { userId, id }));
    },
    async list(userId, filters) {
      return z.array(Artifact).parse(await call("artifacts.list", { ...filters, userId }));
    },
  };
}
