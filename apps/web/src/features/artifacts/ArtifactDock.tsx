"use client";

import { useTranslations } from "next-intl";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery.ts";
import { ArtifactPanel } from "./ArtifactPanel";

const WIDE_QUERY = "(min-width: 1280px)";
const MIN_PERCENT = 30;
const MAX_PERCENT = 70;
const DEFAULT_PERCENT = 45;

const clamp = (value: number): number => Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, value));

/** Only one instance is mounted, so a sandboxed page runs once */
export function ArtifactDock({
  id,
  onClose,
  inLibrary = false,
}: {
  id: string;
  onClose: () => void;
  inLibrary?: boolean;
}) {
  const t = useTranslations("artifacts.panel");
  // beside the content from `xl`, over the screen below it
  const wide = useMediaQuery(WIDE_QUERY);
  const [percent, setPercent] = useState(DEFAULT_PERCENT);
  const dragging = useRef(false);

  if (!wide) {
    return (
      <div className="bg-background fixed inset-0 z-40">
        <ArtifactPanel id={id} onClose={onClose} inLibrary={inLibrary} />
      </div>
    );
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!dragging.current) return;
    const bounds = event.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
    if (!bounds || bounds.width === 0) return;
    setPercent(clamp(((bounds.right - event.clientX) / bounds.width) * 100));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "ArrowLeft") setPercent((current) => clamp(current + 3));
    if (event.key === "ArrowRight") setPercent((current) => clamp(current - 3));
  };

  return (
    <aside
      className="border-border relative flex min-h-0 shrink-0 border-l"
      style={{ width: `${percent}%` }}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("resize")}
        aria-valuemin={MIN_PERCENT}
        aria-valuemax={MAX_PERCENT}
        aria-valuenow={Math.round(percent)}
        tabIndex={0}
        onPointerDown={(event) => {
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onKeyDown={onKeyDown}
        className="hover:bg-accent-soft focus-visible:bg-accent-soft absolute inset-y-0 -left-1.5 z-10 w-3 cursor-col-resize outline-none touch-none"
      />
      <div className="min-h-0 min-w-0 flex-1">
        <ArtifactPanel id={id} onClose={onClose} inLibrary={inLibrary} />
      </div>
    </aside>
  );
}
