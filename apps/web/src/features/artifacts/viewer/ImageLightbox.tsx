"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { cn } from "@mosaic/ui/lib/utils";
import { DownloadSimple, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { usePanZoom } from "./usePanZoom.ts";
import { ZoomBar } from "./ZoomBar";

/** One picture over the whole screen */
export function ImageLightbox({
  open,
  onClose,
  src,
  title,
}: {
  open: boolean;
  onClose: () => void;
  src: string;
  title: string;
}) {
  const t = useTranslations("artifacts.viewer");
  const { view, picture, stageRef, zoom, fit, onKeyDown, handlers } = usePanZoom();
  return (
    <Dialog
      sheet={false}
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        fit();
        onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        onKeyDown={onKeyDown}
        className="bg-background flex h-dvh max-h-dvh w-screen max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ring-0 sm:max-w-full"
      >
        <header className="border-border flex items-center gap-2 border-b px-3 py-2">
          <DialogTitle className="min-w-0 flex-1 truncate pr-0 text-[15px]">{title}</DialogTitle>
          <ZoomBar
            zoom={view.scale}
            onStep={(direction) => zoom(direction === 1 ? 1.5 : 1 / 1.5)}
            onFit={fit}
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("download")}
            render={<a href={src} download />}
          >
            <DownloadSimple weight="regular" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={t("close")} onClick={onClose}>
            <X weight="bold" />
          </Button>
        </header>
        <div
          ref={stageRef}
          {...handlers}
          className={cn(
            "grid min-h-0 flex-1 touch-none select-none place-items-center overflow-hidden",
            view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
          )}
        >
          {/* served by the owner's session, no public URL, so no image optimizer */}
          {/* oxlint-disable-next-line nextjs/no-img-element */}
          <img
            ref={picture}
            src={src}
            alt={title}
            draggable={false}
            className="max-h-full max-w-full min-h-0"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
