import { useEffect, useId, useSyncExternalStore } from "react";

interface Open {
  id: string;
  name: string;
}

let open: readonly Open[] = [];
let missed = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const emit = (): void => {
  for (const listener of listeners) listener();
};

/** Names what is open on the screen, so the tab can say it; the last one opened wins */
export function useItemTitle(name: string | null | undefined): void {
  const id = useId();
  useEffect(() => {
    const shown = name?.trim();
    if (!shown) return undefined;
    open = [...open, { id, name: shown }];
    emit();
    return () => {
      open = open.filter((item) => item.id !== id);
      emit();
    };
  }, [id, name]);
}

/** How many notices arrived while the tab was hidden; they stand in front of its title */
export function setMissedCount(count: number): void {
  missed = count;
  emit();
}

const topName = (): string | undefined => open.at(-1)?.name;
const count = (): number => missed;

export const useTitleState = (): { item: string | undefined; missed: number } => ({
  item: useSyncExternalStore(subscribe, topName, () => undefined),
  missed: useSyncExternalStore(subscribe, count, () => 0),
});

/** The unread count, then the names from the closest to the widest, without repeats */
export function titleOf(parts: ReadonlyArray<string | undefined>, unseen = 0): string {
  const said = [
    ...new Set([...parts, "MosaicOne"].filter((part) => part !== undefined && part !== "")),
  ];
  return `${unseen > 0 ? `(${unseen}) ` : ""}${said.join(" · ")}`;
}
