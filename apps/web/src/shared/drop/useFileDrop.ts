"use client";

import { useTranslations } from "next-intl";
import { type DragEvent, useState } from "react";
import { toastStore } from "../toast/toast-store.ts";
import { isOutsideFileDrag } from "./drag-guard.ts";
import { readDrop } from "./file-drag.ts";

interface FileDropHandlers {
  onDragEnter(event: DragEvent<HTMLElement>): void;
  onDragOver(event: DragEvent<HTMLElement>): void;
  onDragLeave(event: DragEvent<HTMLElement>): void;
  onDrop(event: DragEvent<HTMLElement>): void;
}

export interface FileDrop {
  /** files are held over the zone */
  over: boolean;
  handlers: FileDropHandlers;
}

const holds = (zone: Element, node: EventTarget | null): boolean =>
  node instanceof Node && zone.contains(node);

/** Makes an element take files dragged from outside the page, spread `handlers` onto it */
export function useFileDrop(
  onFiles: (files: File[]) => void,
  { enabled = true }: { enabled?: boolean } = {},
): FileDrop {
  const t = useTranslations("fileDrop");
  const [over, setOver] = useState(false);

  // events of a portalled window bubble here through React, though it is not over the zone
  const accepts = (event: DragEvent<HTMLElement>): boolean =>
    enabled &&
    holds(event.currentTarget, event.target) &&
    isOutsideFileDrag(event.dataTransfer.types);

  const hover = (event: DragEvent<HTMLElement>): void => {
    if (!accepts(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setOver(true);
  };

  return {
    over: over && enabled,
    handlers: {
      onDragEnter: hover,
      onDragOver: hover,
      onDragLeave: (event) => {
        if (!holds(event.currentTarget, event.relatedTarget)) setOver(false);
      },
      onDrop: (event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        setOver(false);
        const { files, folders } = readDrop(event.dataTransfer);
        if (folders > 0) {
          toastStore.push({
            type: "warning",
            message: t("folders"),
            description: t("foldersHint"),
          });
        }
        if (files.length > 0) onFiles(files);
      },
    },
  };
}
