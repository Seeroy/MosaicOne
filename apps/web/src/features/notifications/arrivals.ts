/** The first load brings no arrivals */
export function arrivalsOf<T extends { id: string; read: boolean }>(
  seen: ReadonlySet<string> | null,
  items: readonly T[],
): T[] {
  return seen === null ? [] : items.filter((item) => !item.read && !seen.has(item.id));
}
