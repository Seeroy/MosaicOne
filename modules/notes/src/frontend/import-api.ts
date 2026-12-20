import { type ModuleApi, ModuleApiError } from "@mosaic/sdk/frontend";
import { z } from "zod";
import {
  IMPORT_ERRORS,
  IMPORT_SOURCES,
  IMPORT_STATUSES,
  type ImportErrorCode,
  type ImportSource,
} from "../import-codes.ts";

const ImportSchema = z.object({
  id: z.uuid(),
  source: z.enum(IMPORT_SOURCES),
  fileName: z.string(),
  status: z.enum(IMPORT_STATUSES),
  errorCode: z.string().nullable(),
  found: z.number(),
  known: z.number(),
  created: z.number(),
  trashed: z.number(),
  empty: z.number(),
  attachments: z.number(),
  broken: z.number(),
  lost: z.number(),
  attached: z.number(),
  unsaved: z.number(),
});

export const ImportListSchema = z.object({ imports: z.array(ImportSchema) });
export const ImportDetailSchema = ImportSchema.extend({ sample: z.array(z.string()) });
export type ImportDetail = z.output<typeof ImportDetailSchema>;

const CreatedSchema = z.object({ id: z.uuid(), chunks: z.number(), chunkBytes: z.number() });
export const AcceptedSchema = z.object({ id: z.uuid() });
const ChunkSchema = z.object({ n: z.number() });
const RefusalSchema = z.object({ code: z.enum(IMPORT_ERRORS) });

export type ImportFailure = ImportErrorCode | "NETWORK";

export const failureOf = (error: unknown): ImportFailure => {
  const refusal = error instanceof ModuleApiError ? RefusalSchema.safeParse(error.body) : null;
  return refusal?.success ? refusal.data.code : "NETWORK";
};

/** The code a finished import carries; one this screen does not know is an unexplained failure of the import */
export const storedFailure = (code: string | null): ImportErrorCode =>
  IMPORT_ERRORS.find((known) => known === code) ?? "NOTES_IMPORT_FAILED";

const base64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      resolve(url.slice(url.indexOf(",") + 1));
    });
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(blob);
  });

/** Sends a file piece by piece and asks the hub to read it; answers with the id of the import */
export async function upload(
  api: ModuleApi,
  source: ImportSource,
  file: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  const created = await api.send("POST", "/imports", CreatedSchema, {
    body: { source, fileName: file.name.slice(0, 200), bytes: file.size },
  });
  for (let n = 0; n < created.chunks; n += 1) {
    onProgress(Math.round((n / created.chunks) * 100));
    const piece = file.slice(n * created.chunkBytes, (n + 1) * created.chunkBytes);
    await api.send("PUT", "/imports/chunk", ChunkSchema, {
      query: { id: created.id, n: String(n) },
      body: { data: await base64(piece) },
    });
  }
  await api.send("POST", "/imports/start", AcceptedSchema, { query: { id: created.id } });
  return created.id;
}
