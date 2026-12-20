import type { ComponentType } from "react";
import { hideModal, nextModalKey, pushModal, removeModal, useModalStore } from "./store.ts";

/** What every window gets besides its own props */
export interface ModalControls<Result> {
  close: (result: Result | null) => void;
  /** spread into `<Dialog>`; only the top window answers Escape and a press outside */
  rootProps: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onOpenChangeComplete: (open: boolean) => void;
  };
}

export type ModalComponentProps<Props, Result> = Props & { modal: ModalControls<Result> };

export interface ModalHandle<Props, Result> {
  readonly id: string;
  /** resolves with what the window closed with, or `null` when it was dismissed */
  open: (props: Props) => Promise<Result | null>;
}

/** the handle is the whole registry, so a wrong name or wrong props do not compile */
export function defineModal<Props extends object, Result = true>({
  id,
  component: Component,
  single = true,
}: {
  id: string;
  component: ComponentType<ModalComponentProps<Props, Result>>;
  /** opening again replaces the window already open; `false` lets copies stack */
  single?: boolean;
}): ModalHandle<Props, Result> {
  return {
    id,
    open: (props) => {
      if (single) {
        for (const entry of useModalStore.getState().stack) {
          if (entry.id === id && entry.open) entry.dismiss();
        }
      }
      return new Promise<Result | null>((resolve) => {
        const key = nextModalKey();
        let settled = false;
        const close = (result: Result | null): void => {
          if (settled) return;
          settled = true;
          resolve(result);
          hideModal(key);
        };
        pushModal({
          key,
          id,
          open: true,
          dismiss: () => close(null),
          render: ({ open, isTop }) => (
            <Component
              {...props}
              modal={{
                close,
                rootProps: {
                  open,
                  onOpenChange: (next: boolean) => {
                    if (!next && isTop) close(null);
                  },
                  onOpenChangeComplete: (next: boolean) => {
                    if (!next) removeModal(key);
                  },
                },
              }}
            />
          ),
        });
      });
    },
  };
}
