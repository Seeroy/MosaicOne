// a page still loads its data when it opens
const WAIT_MS = 5_000;
const SHINE_MS = 2_000;

const FRAME = { outlineOffset: "4px", borderRadius: "var(--radius-card)" } as const;

function shine(anchor: HTMLElement): void {
  const block = anchor.closest("section") ?? anchor;
  const tall = block.offsetHeight > window.innerHeight / 2;
  block.scrollIntoView({ block: tall ? "start" : "center" });
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  block.animate(
    [
      { outline: "2px solid var(--accent)", ...FRAME },
      { outline: "2px solid transparent", ...FRAME },
    ],
    { duration: SHINE_MS, easing: still ? "step-end" : "ease-in" },
  );
}

/** Scrolls to a setting and marks it for a moment, as soon as its page has drawn it */
export function revealSetting(id: string): void {
  const found = document.getElementById(id);
  if (found) {
    shine(found);
    return;
  }
  const observer = new MutationObserver(() => {
    const drawn = document.getElementById(id);
    if (!drawn) return;
    observer.disconnect();
    shine(drawn);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(() => observer.disconnect(), WAIT_MS);
}
