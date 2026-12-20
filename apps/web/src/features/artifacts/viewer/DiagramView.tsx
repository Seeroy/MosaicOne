"use client";

import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { SANDBOX_ATTRIBUTES } from "../sandbox.ts";
import { DIAGRAM_STATE, DIAGRAM_ZOOM, diagramDocument } from "./diagram-document.ts";
import { diagramColors } from "./theme-colors.ts";
import { stepZoom } from "./zoom.ts";
import { ZoomBar } from "./ZoomBar";

type State = "drawing" | "drawn" | "failed";

// a static file of the web app, not a call to the api
async function mermaidLibrary(): Promise<string> {
  const response = await fetch("/vendor/mermaid.min.js");
  if (!response.ok) throw new Error(`mermaid ${response.status}`);
  return response.text();
}

/** Drawn by Mermaid inside the sandbox, the panel only hears whether it worked */
export function DiagramView({ source, title }: { source: string; title: string }) {
  const t = useTranslations("artifacts");
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<State>("drawing");
  const [zoom, setZoom] = useState(1);
  const library = useQuery({
    queryKey: ["vendor", "mermaid"],
    queryFn: mermaidLibrary,
    staleTime: Infinity,
  });
  const doc = useMemo(
    () => (library.data ? diagramDocument(source, library.data, diagramColors()) : null),
    [source, library.data],
  );

  useEffect(() => {
    setState("drawing");
    setZoom(1);
    const listen = (event: MessageEvent<unknown>): void => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (typeof data !== "object" || data === null || !(DIAGRAM_STATE in data)) return;
      setState(data[DIAGRAM_STATE] === "drawn" ? "drawn" : "failed");
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [doc]);

  useEffect(() => {
    // a zoom chosen while the frame was still drawing is sent again once it listens
    frame.current?.contentWindow?.postMessage({ [DIAGRAM_ZOOM]: zoom }, "*");
  }, [zoom, state]);

  const failed = library.isError || state === "failed";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {failed ? (
        <ErrorNotice
          className="m-4"
          title={t("viewer.diagramFailed.title")}
          explanation={t("viewer.diagramFailed.explanation")}
          hint={t("viewer.diagramFailed.action")}
        />
      ) : (
        <>
          <div className="border-border flex items-center justify-end gap-2 border-b px-3 py-1">
            {state === "drawing" && (
              <span role="status" className="text-muted-foreground mr-auto text-xs">
                {t("viewer.loading")}
              </span>
            )}
            <ZoomBar
              zoom={zoom}
              onStep={(direction) => setZoom((current) => stepZoom(current, direction))}
              onFit={() => setZoom(1)}
            />
          </div>
          {doc !== null && (
            <iframe
              ref={frame}
              title={`${t("viewer.diagram")}: ${title}`}
              sandbox={SANDBOX_ATTRIBUTES}
              srcDoc={doc}
              referrerPolicy="no-referrer"
              className="bg-surface-solid min-h-80 w-full flex-1 border-0"
            />
          )}
          <p className="text-meta border-border border-t px-3 py-1.5 font-mono text-[11px]">
            {t("panel.sandbox")}
          </p>
        </>
      )}
    </div>
  );
}
