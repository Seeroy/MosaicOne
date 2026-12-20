"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";
import { Drawer as DrawerPrimitive } from "@animate-ui/react/primitives/base-ui/drawer";
import { motionTokens, scaleTransition } from "@animate-ui/react/utils/motion";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { usePackageScope } from "@mosaic/ui/lib/package-scope";
import { useIsPhone } from "@mosaic/ui/lib/useIsPhone";
import { cn } from "@mosaic/ui/lib/utils";

import { Button } from "@mosaic/ui/components/ui/button";
import { XIcon } from "@phosphor-icons/react";

const SheetContext = React.createContext(false);

// windows and sheets run quicker than the library sets them, the CSS growth below and in the styles follows
const PACE = 0.7;
const paced = <Name extends keyof typeof motionTokens.transition>(name: Name) =>
  scaleTransition(motionTokens.transition[name], PACE);
const BACKDROP = paced("overlay");
const ENTER = {
  ...scaleTransition(motionTokens.spring.dialog, PACE),
  opacity: paced("dialogFade"),
};
const EXIT = paced("dismiss");
const SHEET_ENTER = paced("drawer");
const SHEET_EXIT = paced("drawerOut");

const OVERLAY = "fixed inset-0 isolate z-50 bg-black/55";

// the library ends the entrance on a zero blur and a zero tilt, which still keep the window on a GPU layer of its own
const FLAT = "data-rest:transform-none! data-rest:filter-none!";

function markRest(popup: HTMLElement | null) {
  if (!popup) return;
  const check = (): void => {
    const { opacity, filter, transform } = popup.style;
    const rest =
      popup.hasAttribute("data-open") &&
      opacity === "1" &&
      filter === "blur(0px)" &&
      transform.endsWith("rotateX(0deg) scale(1)");
    popup.toggleAttribute("data-rest", rest);
  };
  check();
  const observer = new MutationObserver(check);
  observer.observe(popup, { attributeFilter: ["style", "data-open"] });
  return () => observer.disconnect();
}

// grows out of a card by CSS alone, so the growth can switch off its own entrance and exit
const STILL =
  "transition-[opacity,scale] duration-105 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 motion-reduce:transition-none";

type DialogProps = Pick<
  BaseDialog.Root.Props,
  "open" | "defaultOpen" | "onOpenChangeComplete" | "modal" | "disablePointerDismissal"
> & {
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** a bottom sheet on a phone that swipes away, `false` keeps it where its classes put it */
  sheet?: boolean;
  children?: React.ReactNode;
};

function Dialog({ sheet = true, open, onOpenChange, children, ...props }: DialogProps) {
  const phone = useIsPhone();
  const [uncontrolled, setUncontrolled] = React.useState(props.defaultOpen ?? false);
  const shown = open ?? uncontrolled;
  const wanted = sheet && phone;
  // the kind is settled while the window is closed: turning the phone must not throw away what was typed
  const [asSheet, setAsSheet] = React.useState(wanted);
  if (!shown && asSheet !== wanted) setAsSheet(wanted);

  const changed = (next: boolean): void => {
    setUncontrolled(next);
    onOpenChange?.(next);
  };
  const rootProps = { ...props, ...(open === undefined ? {} : { open }), onOpenChange: changed };
  return (
    <SheetContext value={asSheet}>
      {asSheet ? (
        <DrawerPrimitive.Root {...rootProps}>
          <DrawerPrimitive.VirtualKeyboardProvider>
            {children}
          </DrawerPrimitive.VirtualKeyboardProvider>
        </DrawerPrimitive.Root>
      ) : (
        <DialogPrimitive.Root data-slot="dialog" {...rootProps}>
          {children}
        </DialogPrimitive.Root>
      )}
    </SheetContext>
  );
}

function DialogTrigger({ ...props }: BaseDialog.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: BaseDialog.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...usePackageScope()} {...props} />;
}

function DialogClose({ ...props }: BaseDialog.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(OVERLAY, className)}
      transition={BACKDROP}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  tall = false,
  grows = false,
  ...props
}: Omit<
  DialogPrimitive.Popup.Props,
  "className" | "style" | "render" | "ref" | "from" | "transition" | "exitTransition"
> & {
  className?: string;
  showCloseButton?: boolean;
  /** an editor: on a phone the sheet takes almost the whole screen, so there is room to write */
  tall?: boolean;
  /** the window of a card opened through `@mosaic/ui/lib/grow` */
  grows?: boolean;
}) {
  const texts = useUiTexts();
  const scope = usePackageScope();
  const sheet = React.use(SheetContext);
  const content = (
    <>
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close
          data-slot="dialog-close"
          render={<Button variant="ghost" className="absolute top-2 right-2" size="icon-sm" />}
        >
          <XIcon />
          <span className="sr-only">{texts.close}</span>
        </DialogPrimitive.Close>
      )}
    </>
  );
  if (sheet) {
    return (
      <DrawerPrimitive.Portal {...scope}>
        <DrawerPrimitive.Backdrop
          data-slot="dialog-overlay"
          className="fixed inset-0 z-50 bg-black/40"
          transition={BACKDROP}
        />
        <DrawerPrimitive.Viewport className="fixed inset-0 z-50 flex items-end pb-(--drawer-keyboard-inset,0px)">
          <DrawerPrimitive.Popup
            data-slot="dialog-content"
            transition={SHEET_ENTER}
            exitTransition={SHEET_EXIT}
            className={cn(
              "relative grid max-h-[92dvh] w-full gap-4 overflow-y-auto overscroll-contain rounded-t-card bg-popover p-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-sm text-popover-foreground shadow-(--elev-raised) outline-none",
              className,
              // whatever size the window asked for on a desk, on a phone it is as wide as the screen and sits below
              "max-sm:max-w-full max-sm:rounded-b-none",
              tall && "h-[94dvh] max-h-[94dvh]",
            )}
            {...props}
          >
            <span
              aria-hidden="true"
              className="bg-border-strong absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full"
            />
            {content}
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Viewport>
      </DrawerPrimitive.Portal>
    );
  }
  const frame = cn(
    "fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-card bg-popover p-5 text-sm text-popover-foreground shadow-(--elev-raised) ring-1 ring-foreground/10 outline-none sm:max-w-sm",
    className,
  );
  if (grows) {
    return (
      <BaseDialog.Portal {...scope}>
        <BaseDialog.Backdrop data-slot="dialog-overlay" className={cn(OVERLAY, STILL)} />
        <BaseDialog.Popup data-slot="dialog-content" className={cn(frame, STILL)} {...props}>
          {content}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    );
  }
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        ref={markRest}
        data-slot="dialog-content"
        className={cn(frame, FLAT)}
        transition={ENTER}
        exitTransition={EXIT}
        {...props}
      >
        {content}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="dialog-header" className={cn("flex flex-col gap-2", className)} {...props} />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
}) {
  const texts = useUiTexts();
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end", className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          {texts.close}
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: BaseDialog.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("pr-8 text-base leading-snug font-semibold", className)}
      {...props}
    />
  );
}

function DialogDescription({ className, ...props }: BaseDialog.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
