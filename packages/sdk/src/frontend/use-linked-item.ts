import { useRef } from "react";
import { useHost } from "./host-context.ts";

export interface LinkedItem {
  /** the id from the address, when an item is open */
  id: string | undefined;
  open(id: string): void;
  close(): void;
}

/** opening adds a history step, so Back closes the item, and closing one opened by a link goes to the list */
export function useLinkedItem(base: string, id: string | undefined): LinkedItem {
  const host = useHost();
  // set when this screen opened the item, so going back returns to it rather than leaving the app
  const pushed = useRef(false);
  return {
    id,
    open: (next) => {
      pushed.current = true;
      host.navigate(`${base}/${encodeURIComponent(next)}`);
    },
    close: () => {
      if (id === undefined) return;
      if (pushed.current) host.back();
      else host.navigate(base, { replace: true });
      pushed.current = false;
    },
  };
}
