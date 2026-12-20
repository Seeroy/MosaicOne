"use client";

import { useRouter } from "next/navigation";
import { parseAsString, useQueryState } from "nuqs";
import { useRef } from "react";

export interface OpenItem {
  /** the id in the address, or null when nothing is open */
  id: string | null;
  open(id: string): void;
  close(): void;
}

/** Opening pushes history so Back closes the item, an external link closes to the list */
export function useOpenItem(key: string): OpenItem {
  const router = useRouter();
  const [id, setId] = useQueryState(key, parseAsString);
  // set when opened here, so back stays in the app
  const pushed = useRef(false);
  return {
    id,
    open: (next) => {
      pushed.current = true;
      void setId(next, { history: "push" });
    },
    close: () => {
      if (id === null) return;
      if (pushed.current) router.back();
      else void setId(null, { history: "replace" });
      pushed.current = false;
    },
  };
}
