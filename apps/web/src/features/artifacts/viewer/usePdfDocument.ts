import { downloadArtifact, downloadArtifactQueryKey } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useState } from "react";
import { type Problem, toProblem } from "@/shared/api/problem";

export type PdfState =
  | { status: "loading" }
  | { status: "ready"; pdf: PDFDocumentProxy; ratio: number }
  | { status: "locked" }
  | { status: "broken" }
  | { status: "unreachable"; problem: Problem };

const ASSETS = "/vendor/pdfjs";

async function open(bytes: ArrayBuffer) {
  // the legacy build also runs in the older web views of phones
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}/pdf.worker.min.mjs`;
  return pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: `${ASSETS}/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${ASSETS}/standard_fonts/`,
    wasmUrl: `${ASSETS}/wasm/`,
    iccUrl: `${ASSETS}/iccs/`,
    enableXfa: false,
  });
}

/** The bytes come under the session of the owner, pdf.js only draws them */
export function usePdfDocument(id: string, version: number): PdfState {
  const options = { path: { id }, query: { version } };
  const file = useQuery({
    queryKey: downloadArtifactQueryKey(options),
    queryFn: async ({ signal }) => {
      const { data } = await downloadArtifact({
        ...options,
        parseAs: "blob",
        signal,
        throwOnError: true,
      });
      return data;
    },
    // a version never changes, and a large file should not stay in memory for long
    staleTime: Infinity,
    gcTime: 60_000,
  });
  const [state, setState] = useState<PdfState>({ status: "loading" });

  useEffect(() => {
    setState({ status: "loading" });
    const blob = file.data;
    if (!blob) return;
    let gone = false;
    let close: (() => void) | undefined;
    const load = async (): Promise<void> => {
      const task = await open(await blob.arrayBuffer());
      close = () => void task.destroy();
      if (gone) return close();
      const pdf = await task.promise;
      const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
      if (!gone) setState({ status: "ready", pdf, ratio: first.height / first.width });
    };
    load().catch((error: unknown) => {
      if (gone) return;
      const locked = error instanceof Error && error.name === "PasswordException";
      setState({ status: locked ? "locked" : "broken" });
    });
    return () => {
      gone = true;
      close?.();
    };
  }, [file.data]);

  return file.isError ? { status: "unreachable", problem: toProblem(file.error) } : state;
}
