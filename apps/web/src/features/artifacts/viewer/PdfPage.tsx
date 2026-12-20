"use client";

import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { type RefObject, useEffect, useRef, useState } from "react";

// a canvas larger than this runs a phone out of memory
const MAX_PIXELS = 8_000_000;

/** Drawn only while it is near the screen, so a long file stays light */
export function PdfPage({
  pdf,
  number,
  width,
  ratio,
  label,
  scroller,
}: {
  pdf: PDFDocumentProxy;
  number: number;
  /** css pixels */
  width: number;
  /** height over width, of the first page until this one is read */
  ratio: number;
  label: string;
  scroller: RefObject<HTMLDivElement | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [own, setOwn] = useState<number | null>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const watcher = new IntersectionObserver(
      (entries) => setNear(entries.some((entry) => entry.isIntersecting)),
      { root: scroller.current, rootMargin: "600px 0px" },
    );
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [scroller]);

  useEffect(() => {
    if (!near) {
      host.current?.replaceChildren();
      return;
    }
    let gone = false;
    let task: RenderTask | undefined;
    const draw = async (): Promise<void> => {
      const page = await pdf.getPage(number);
      if (gone) return;
      const natural = page.getViewport({ scale: 1 });
      const height = natural.height / natural.width;
      setOwn(height);
      const dense = Math.min(
        window.devicePixelRatio,
        2,
        Math.sqrt(MAX_PIXELS / (width * width * height)),
      );
      const viewport = page.getViewport({ scale: (width / natural.width) * dense });
      // a fresh canvas each time: the old picture stays until the new one is ready
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.className = "block size-full";
      task = page.render({ canvas, viewport });
      await task.promise;
      if (!gone) host.current?.replaceChildren(canvas);
    };
    // a cancelled drawing rejects, and a page that cannot be drawn stays blank
    draw().catch(() => {});
    return () => {
      gone = true;
      task?.cancel();
    };
  }, [near, pdf, number, width]);

  return (
    <div
      ref={host}
      role="img"
      aria-label={label}
      className="mx-auto shrink-0 overflow-hidden rounded-small bg-white shadow-sm ring-1 ring-border"
      style={{ width, height: width * (own ?? ratio) }}
    />
  );
}
