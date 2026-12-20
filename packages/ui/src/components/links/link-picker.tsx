"use client";

import { SearchField } from "@mosaic/ui/components/search-field";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import type { KeyboardEvent, ReactNode } from "react";

// React carries keys out of a portal to the editor underneath, which would save on Cmd+Enter
const keepKeys = (event: KeyboardEvent): void => {
  if (event.key === "Enter") event.stopPropagation();
};

/** The window of "Link with...": a search line and what it found, over the card it was opened from */
export function LinkPicker({
  open,
  onClose,
  title,
  searchLabel,
  query,
  onQuery,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  searchLabel: string;
  query: string;
  onQuery: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        tall
        onKeyDown={keepKeys}
        className="flex flex-col gap-3 overflow-hidden sm:h-[min(32rem,calc(100dvh-4rem))] sm:max-w-lg"
      >
        <DialogTitle>{title}</DialogTitle>
        <div className="flex shrink-0">
          <SearchField value={query} onChange={onQuery} label={searchLabel} />
        </div>
        <div
          className="-mx-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain"
          aria-live="polite"
        >
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
