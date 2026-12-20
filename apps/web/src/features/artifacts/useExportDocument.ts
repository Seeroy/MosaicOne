import { exportArtifact, type ExportArtifactData } from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { attachmentName, saveBlob } from "@/shared/files/save-blob.ts";

type Format = ExportArtifactData["query"]["format"];

/** Fetched rather than linked, so a refusal is explained instead of saved as a file */
export function useExportDocument(id: string, title: string, version: number) {
  return useMutation({
    mutationFn: async (format: Format) => {
      const { data, response } = await exportArtifact({
        path: { id },
        query: { format, version },
        parseAs: "blob",
        throwOnError: true,
      });
      const name = attachmentName(response?.headers.get("content-disposition") ?? null);
      saveBlob(data, name ?? `${title}.${format}`);
    },
    meta: QUIET_SUCCESS,
  });
}
