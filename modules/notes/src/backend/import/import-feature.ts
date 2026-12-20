import { type HttpResponse, type HttpRoute, type ModuleCtx, NOT_FOUND } from "@mosaic/sdk";
import { z } from "zod";
import {
  CHUNK_BYTES,
  IMPORT_SOURCES,
  type ImportErrorCode,
  type ImportSource,
  MAX_FILE_BYTES,
} from "../../import-codes.ts";
import { typeOf } from "./files.ts";
import type { ImportDb, ImportRow } from "./import-db.ts";
import { createImportStore } from "./import-store.ts";
import type { ParsedImport } from "./items.ts";
import { parseKeep } from "./keep.ts";
import { parseTelegram } from "./telegram.ts";

const REQUESTED = "notes.import_requested";

const Requested = z.object({ id: z.uuid(), step: z.enum(["parse", "apply"]) });

const CreateBody = z.object({
  source: z.enum(IMPORT_SOURCES),
  fileName: z.string().trim().min(1).max(200),
  bytes: z.number().int().min(1),
});
const ChunkQuery = z.object({ id: z.uuid(), n: z.coerce.number().int().min(0) });
const ChunkBody = z.object({ data: z.base64().max(Math.ceil(CHUNK_BYTES / 3) * 4) });
const IdQuery = z.object({ id: z.uuid() });

const parserOf = (source: ImportSource, bytes: Uint8Array): ParsedImport => {
  switch (source) {
    case "keep":
      return parseKeep(bytes, new Date());
    case "telegram":
      return parseTelegram(bytes, new Date());
    default:
      return source satisfies never;
  }
};

const refused = (status: number, code: ImportErrorCode): HttpResponse => ({
  status,
  body: { code },
});
const invalid: HttpResponse = { status: 400, body: { error: "invalid" } };

/** the creation, every piece and the start of one file make one entry of the audit log */
const uploadOf = (row: ImportRow) => ({
  action: "import.upload",
  resourceId: row.id,
  resourceName: row.fileName,
});

/** the long steps are module events, so the core queue runs and retries them */
export function registerImports(ctx: ModuleCtx): HttpRoute[] {
  const store = createImportStore(ctx.db<ImportDb>());
  const requested = ctx.events.define(REQUESTED, { version: 1, payload: Requested });

  ctx.events.on(`mosaic.notes/${REQUESTED}`, async (event) => {
    const { id, step } = Requested.parse(event.payload);
    let applied: ImportRow | null = null;
    try {
      if (step === "parse") await store.read(event.userId, id, parserOf);
      else if (await store.apply(event.userId, id)) {
        await attach(event.userId, id);
        applied = await store.finish(event.userId, id);
      }
    } catch (error: unknown) {
      ctx.logger.error("An import of notes failed", {
        id,
        step,
        error: error instanceof Error ? error.message.slice(0, 300) : "unknown",
      });
      await store.move(event.userId, id, ["queued", "applying"], "failed", "NOTES_IMPORT_FAILED");
      return;
    }
    if (applied) {
      const { created, attached, unsaved } = applied;
      await ctx.audit.note(event.userId, "import.applied", { created, attached, unsaved });
    }
  });

  /** one by one, so a run cut short resumes where it stopped */
  async function attach(userId: string, importId: string): Promise<void> {
    for (let file = await store.nextFile(importId); file; file = await store.nextFile(importId)) {
      let artifactId: string | null = null;
      try {
        const made = await ctx.artifacts.create({
          userId,
          ...typeOf(file.name),
          title: file.name.slice(0, 200),
          content: new Uint8Array(file.data),
          sourceRef: file.noteId,
        });
        artifactId = made.id;
      } catch (error: unknown) {
        // a full library must not take the notes down with it
        ctx.logger.error("A file of an imported note was not saved", {
          id: importId,
          error: error instanceof Error ? error.message.slice(0, 300) : "unknown",
        });
      }
      await store.fileDone(importId, file, artifactId);
    }
  }

  /** Hands a step to the queue; an import that could not be queued goes back to where it was */
  const enqueue = async (
    userId: string,
    id: string,
    step: "parse" | "apply",
  ): Promise<HttpResponse> => {
    const [from, to] =
      step === "parse" ? (["uploading", "queued"] as const) : (["ready", "applying"] as const);
    if (!(await store.move(userId, id, [from], to))) return refused(409, "NOTES_IMPORT_STATE");
    try {
      await requested.emit({ id, step }, { userId });
    } catch (error: unknown) {
      await store.move(userId, id, [to], from);
      throw error;
    }
    return { status: 202, body: { id } };
  };

  const shown = async (userId: string, row: ImportRow) => ({
    ...row,
    sample: row.status === "ready" ? await store.sample(userId, row) : [],
  });

  return [
    {
      method: "GET",
      path: "/imports",
      handler: async (request) => ({
        status: 200,
        body: { imports: await store.list(request.userId) },
      }),
    },
    {
      method: "GET",
      path: "/imports/one",
      handler: async (request) => {
        const query = IdQuery.safeParse(request.query);
        if (!query.success) return invalid;
        const row = await store.find(request.userId, query.data.id);
        return row ? { status: 200, body: await shown(request.userId, row) } : NOT_FOUND;
      },
    },
    {
      method: "POST",
      path: "/imports",
      handler: async (request) => {
        const body = CreateBody.safeParse(request.body);
        if (!body.success) return invalid;
        if (body.data.bytes > MAX_FILE_BYTES) return refused(413, "NOTES_IMPORT_TOO_LARGE");
        const row = await store.create(request.userId, {
          ...body.data,
          chunks: Math.ceil(body.data.bytes / CHUNK_BYTES),
        });
        return row
          ? {
              status: 201,
              body: { id: row.id, chunks: row.chunks, chunkBytes: CHUNK_BYTES },
              audit: uploadOf(row),
            }
          : refused(409, "NOTES_IMPORT_BUSY");
      },
    },
    {
      method: "PUT",
      path: "/imports/chunk",
      handler: async (request) => {
        const query = ChunkQuery.safeParse(request.query);
        const body = ChunkBody.safeParse(request.body);
        if (!query.success || !body.success) return invalid;
        const row = await store.find(request.userId, query.data.id);
        if (!row) return NOT_FOUND;
        if (row.status !== "uploading") return refused(409, "NOTES_IMPORT_STATE");
        const data = Buffer.from(body.data.data, "base64");
        const { n } = query.data;
        const expected = n === row.chunks - 1 ? row.bytes - n * CHUNK_BYTES : CHUNK_BYTES;
        if (n >= row.chunks || data.byteLength !== expected)
          return refused(422, "NOTES_IMPORT_INCOMPLETE");
        await store.putChunk(row.id, n, data);
        return { status: 200, body: { n }, audit: uploadOf(row) };
      },
    },
    {
      method: "POST",
      path: "/imports/start",
      handler: async (request) => {
        const query = IdQuery.safeParse(request.query);
        if (!query.success) return invalid;
        const row = await store.find(request.userId, query.data.id);
        if (!row) return NOT_FOUND;
        if (row.status !== "uploading") return refused(409, "NOTES_IMPORT_STATE");
        const uploaded = await store.uploadedBytes(row.id);
        if (uploaded.chunks !== row.chunks || uploaded.bytes !== row.bytes)
          return refused(422, "NOTES_IMPORT_INCOMPLETE");
        const queued = await enqueue(request.userId, row.id, "parse");
        return { ...queued, audit: uploadOf(row) };
      },
    },
    {
      method: "POST",
      path: "/imports/apply",
      handler: async (request) => {
        const query = IdQuery.safeParse(request.query);
        if (!query.success) return invalid;
        const row = await store.find(request.userId, query.data.id);
        return row ? enqueue(request.userId, row.id, "apply") : NOT_FOUND;
      },
    },
    {
      method: "DELETE",
      path: "/imports/one",
      handler: async (request) => {
        const query = IdQuery.safeParse(request.query);
        if (!query.success) return invalid;
        if (!(await store.find(request.userId, query.data.id))) return NOT_FOUND;
        return (await store.remove(request.userId, query.data.id))
          ? { status: 200, body: { deleted: true } }
          : refused(409, "NOTES_IMPORT_BUSY");
      },
    },
  ];
}
