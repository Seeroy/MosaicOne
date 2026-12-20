"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { DownloadSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { downloadHref } from "../artifact-meta.ts";
import { PdfPage } from "./PdfPage";
import { usePdfDocument } from "./usePdfDocument.ts";
import { stepZoom } from "./zoom.ts";
import { ZoomBar } from "./ZoomBar";

// the gutters of the scroll area on both sides
const GUTTERS = 32;
// a page wider than this is harder to read, not easier
const READING_WIDTH = 900;

export function PdfView({ id, version }: { id: string; version: number }) {
  const t = useTranslations("artifacts.viewer");
  const state = usePdfDocument(id, version);
  const scroller = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [zoom, setZoom] = useState(1);
  const ready = state.status === "ready";

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const watcher = new ResizeObserver(() => setRoom(element.clientWidth));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [ready]);

  if (state.status === "loading") {
    return (
      <p role="status" className="text-muted-foreground p-5 text-sm">
        {t("loading")}
      </p>
    );
  }
  if (state.status === "unreachable") {
    return (
      <div className="p-4">
        <ProblemNotice problem={state.problem} />
      </div>
    );
  }
  if (state.status !== "ready") {
    const key = state.status === "locked" ? "pdfLocked" : "pdfFailed";
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <ErrorNotice
          title={t(`${key}.title`)}
          explanation={t(`${key}.explanation`)}
          hint={t(`${key}.action`)}
        />
        <Button render={<a href={downloadHref(id, version)} download />}>
          <DownloadSimple weight="regular" />
          {t("download")}
        </Button>
      </div>
    );
  }

  const total = state.pdf.numPages;
  const width = Math.floor(Math.min(Math.max(room - GUTTERS, 0), READING_WIDTH) * zoom);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="border-border flex items-center justify-between gap-2 border-b px-3 py-1">
        <span className="text-meta font-mono text-[11px]">{t("pdfPages", { count: total })}</span>
        <ZoomBar
          zoom={zoom}
          onStep={(direction) => setZoom((current) => stepZoom(current, direction))}
          onFit={() => setZoom(1)}
        />
      </div>
      <div
        ref={scroller}
        tabIndex={0}
        className="bg-surface-warm focus-visible:ring-ring min-h-80 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <div className="flex w-max min-w-full flex-col gap-3 p-4">
          {width > 0 &&
            Array.from({ length: total }, (_, index) => (
              <PdfPage
                key={index}
                pdf={state.pdf}
                number={index + 1}
                width={width}
                ratio={state.ratio}
                label={t("pdfPage", { page: index + 1, pages: total })}
                scroller={scroller}
              />
            ))}
        </div>
      </div>
    </div>
  );
}
