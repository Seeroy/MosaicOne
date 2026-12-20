"use client";

import { ArrowsOutSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";

const ImageLightbox = dynamic(() => import("./ImageLightbox").then((m) => m.ImageLightbox));

/** The picture in the panel; a click opens it over the whole screen */
export function ImageView({ src, title }: { src: string; title: string }) {
  const t = useTranslations("artifacts.viewer");
  const [open, setOpen] = useState(false);
  // mounted once asked for, and kept so the closing can be animated
  const [wanted, setWanted] = useState(false);
  return (
    <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-4">
      <button
        type="button"
        aria-label={`${t("openImage")}: ${title}`}
        onClick={() => {
          setWanted(true);
          setOpen(true);
        }}
        className="group focus-visible:ring-ring relative max-h-full min-h-0 cursor-zoom-in rounded-control outline-none focus-visible:ring-2"
      >
        {/* served by the owner's session, no public URL, so no image optimizer */}
        {/* oxlint-disable-next-line nextjs/no-img-element */}
        <img src={src} alt={title} className="max-h-[70dvh] max-w-full rounded-control" />
        <span
          aria-hidden="true"
          className="bg-surface-solid text-foreground border-border absolute right-2 bottom-2 grid size-8 place-items-center rounded-small border opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none pointer-coarse:opacity-100"
        >
          <ArrowsOutSimple weight="bold" className="size-4" />
        </span>
      </button>
      {wanted && (
        <ImageLightbox open={open} onClose={() => setOpen(false)} src={src} title={title} />
      )}
    </div>
  );
}
