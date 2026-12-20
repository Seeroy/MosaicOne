let observer: ResizeObserver | undefined;

function rest(entries: readonly ResizeObserverEntry[]): void {
  for (const { target, contentBoxSize } of entries) {
    const height = contentBoxSize[0]?.blockSize;
    // a hidden row has no size to remember yet
    if (!height || !(target instanceof HTMLElement)) continue;
    observer?.unobserve(target);
    target.style.containIntrinsicBlockSize = `auto ${height}px`;
    target.dataset["rest"] = "";
  }
}

/** The `ref` of a `feed-row`: drawn once before it is skipped off screen, since a guessed height makes jumps miss */
export function feedRow(row: HTMLElement | null): (() => void) | undefined {
  if (!row) return undefined;
  observer ??= new ResizeObserver(rest);
  observer.observe(row);
  return () => observer?.unobserve(row);
}
