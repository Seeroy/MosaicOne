"use client";

import { DiscardBar } from "@mosaic/ui/components/discard-bar";
import { EditorLeave } from "@mosaic/ui/components/editor-dialog";
import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useItemTitle } from "@mosaic/ui/lib/page-title";
import { useLeaveGuard } from "@mosaic/ui/lib/useLeaveGuard";
import { cn } from "@mosaic/ui/lib/utils";
import { X } from "@phosphor-icons/react";
import { type KeyboardEvent, type ReactNode, useRef } from "react";

export interface SheetAction {
  label: string;
  run: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
}

/** a short form: a bottom sheet on a phone, a window elsewhere, one wide button at the bottom */
export function FormSheet({
  open = true,
  title,
  onClose,
  dirty = false,
  action,
  footer,
  headerActions,
  tall = true,
  children,
}: {
  open?: boolean;
  title: string;
  onClose: () => void;
  /** something was typed: closing asks first */
  dirty?: boolean;
  /** the button at the bottom, also run by Cmd or Ctrl with Enter */
  action?: SheetAction | undefined;
  /** buttons of its own in place of `action` */
  footer?: ReactNode;
  /** icon buttons beside the close button */
  headerActions?: ReactNode;
  /** `false` lets a short sheet on a phone take only the height it needs */
  tall?: boolean;
  children: ReactNode;
}) {
  const texts = useUiTexts();
  useItemTitle(open ? title : undefined);
  const leaving = useLeaveGuard(dirty && !action?.loading);
  const leave = (): void => leaving.guard(onClose);
  const fields = useRef<HTMLDivElement>(null);
  const run = (): void => {
    action?.run();
    // a refused field may be out of sight, the focus brings it back once it is marked
    requestAnimationFrame(() =>
      fields.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
    );
  };
  const keys = (event: KeyboardEvent): void => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (action && !action.disabled && !action.loading) run();
  };
  const bottom = leaving.asking || action !== undefined || footer !== undefined;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && leave()}>
      <DialogContent
        tall={tall}
        showCloseButton={false}
        onKeyDown={keys}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-4rem)] sm:max-w-lg"
      >
        <div className="flex shrink-0 items-center gap-1 px-5 pt-4 pb-1">
          <DialogTitle className="min-w-0 flex-1 truncate pr-0 text-xl font-semibold tracking-tight">
            {title}
          </DialogTitle>
          {headerActions}
          <Button
            variant="ghost"
            size="icon"
            className="-mr-2"
            aria-label={texts.close}
            onClick={leave}
          >
            <X />
          </Button>
        </div>
        <div
          ref={fields}
          className={cn(
            "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2",
            bottom ? "pb-4" : "pb-[calc(1.25rem+env(safe-area-inset-bottom))]",
          )}
        >
          <EditorLeave value={leaving.guard}>{children}</EditorLeave>
        </div>
        {bottom && (
          <div
            className={cn(
              "flex shrink-0 flex-wrap items-center gap-2 px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]",
              leaving.asking && "bg-accent-soft pt-3",
            )}
          >
            {leaving.asking ? (
              <DiscardBar onStay={leaving.stay} onDiscard={leaving.discard} />
            ) : (
              (footer ??
              (action && (
                <Button
                  variant="primary"
                  className="h-12 w-full text-[15px]"
                  loading={action.loading ?? false}
                  disabled={action.disabled}
                  onClick={run}
                >
                  {action.icon}
                  {action.label}
                </Button>
              )))
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
