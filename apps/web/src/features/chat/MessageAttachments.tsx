"use client";

import type { Attachment } from "@mosaic/api-client";
import { File as FileIcon, FilePdf, FileText, MusicNote, Table } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import Link from "next/link";
import { downloadHref } from "@/features/artifacts/artifact-meta.ts";
import { useArtifactPanel } from "@/features/artifacts/ArtifactPanelContext";
import { formatSize } from "./attachments.ts";

function glyph(kind: Attachment["class"]) {
  switch (kind) {
    case "pdf":
      return FilePdf;
    case "docx":
    case "text":
      return FileText;
    case "xlsx":
    case "csv":
      return Table;
    case "audio":
      return MusicNote;
    case "image":
    case "other":
      return FileIcon;
    default:
      return kind satisfies never;
  }
}

export function MessageAttachments({ items }: { items: Attachment[] }) {
  const panel = useArtifactPanel();
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => {
        const Icon = glyph(item.class);
        const body =
          item.class === "image" ? (
            // served by the owner's session, no public URL, so no image optimizer
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={downloadHref(item.id)}
              alt={item.name}
              loading="lazy"
              className="border-border max-h-40 max-w-56 rounded-small border object-cover"
            />
          ) : (
            <span className="border-border bg-surface-solid flex max-w-64 items-center gap-2 rounded-small border px-2 py-1.5">
              <Icon
                weight="duotone"
                className="text-accent-text size-5 shrink-0"
                aria-hidden="true"
              />
              <span className="flex min-w-0 flex-col text-left">
                <span className="truncate text-[13px] leading-tight">{item.name}</span>
                <span className="text-meta font-mono text-[11px] leading-tight">
                  {formatSize(item.size)}
                </span>
              </span>
            </span>
          );
        const className = cn(
          "focus-visible:ring-ring rounded-small outline-none focus-visible:ring-2",
        );
        return (
          <li key={item.id}>
            {panel ? (
              <button type="button" className={className} onClick={() => panel.open(item.id)}>
                {body}
              </button>
            ) : (
              <Link href={`/artifacts?open=${item.id}`} className={className}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
