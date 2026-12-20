"use client";

import { DiscardBar } from "@mosaic/ui/components/discard-bar";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useItemTitle } from "@mosaic/ui/lib/page-title";
import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { useLeaveGuard } from "@mosaic/ui/lib/useLeaveGuard";
import { cn } from "@mosaic/ui/lib/utils";
import { X } from "@phosphor-icons/react";
import { createContext, type KeyboardEvent, type ReactNode, useContext } from "react";

/** The big name of the thing being edited: no frame, it reads as a heading */
export const editorTitle =
  "placeholder:text-meta w-full shrink-0 bg-transparent text-2xl font-semibold tracking-tight outline-none sm:text-[28px]";

export const EditorLeave = createContext<(then: () => void) => void>((then) => then());

/** for a way out from inside an editor, such as a link to another record: unsaved changes ask first */
export const useLeaveEditor = (): ((then: () => void) => void) => useContext(EditorLeave);

/** saving is explicit (button or Cmd+Enter) and closing with changes asks first, a sheet on phones */
export function EditorDialog({
  open,
  onClose,
  mark,
  label,
  name,
  dirty,
  saving = false,
  grows = false,
  canSave = true,
  onSave,
  actions,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** the tile with the icon of the entity */
  mark: ReactNode;
  /** what is being edited, such as "Note" or "New task" */
  label: string;
  /** the name of the thing, for the title of the tab */
  name?: string | undefined;
  dirty: boolean;
  saving?: boolean;
  /** it grows out of a card of the list */
  grows?: boolean;
  canSave?: boolean;
  onSave: () => void;
  /** buttons of the entity itself, on the left of the bar */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const texts = useUiTexts();
  useItemTitle(open ? name?.trim() || label : undefined);
  const leaving = useLeaveGuard(dirty && !saving);
  const leave = (): void => leaving.guard(onClose);
  const keys = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (canSave && !saving) onSave();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && leave()}>
      <DialogContent
        tall
        grows={grows}
        showCloseButton={false}
        onKeyDown={keys}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-4rem)] sm:max-w-2xl"
      >
        <div className="flex shrink-0 items-center gap-3 px-5 pt-5 sm:px-8">
          {mark}
          <DialogTitle className="text-muted-foreground pr-0 font-mono text-xs font-normal">
            {label}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2 ml-auto sm:-mr-4"
            aria-label={texts.close}
            onClick={leave}
          >
            <X />
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-8">
          <EditorLeave value={leaving.guard}>{children}</EditorLeave>
        </div>
        <div
          className={cn(
            "border-border flex shrink-0 flex-wrap items-center gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-3",
            leaving.asking && "bg-accent-soft",
          )}
        >
          {leaving.asking ? (
            <DiscardBar onStay={leaving.stay} onDiscard={leaving.discard} />
          ) : (
            <>
              <div className="mr-auto flex items-center gap-1">{actions}</div>
              <span className="text-meta font-mono text-[11px] max-sm:hidden">
                ⌘ / Ctrl + Enter
              </span>
              <Button variant="outline" onClick={leave}>
                {texts.cancel}
              </Button>
              <Button variant="primary" loading={saving} disabled={!canSave} onClick={onSave}>
                {texts.save}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
