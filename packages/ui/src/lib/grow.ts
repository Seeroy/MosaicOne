import { flushSync } from "react-dom";

const NAME = "grow";

const card = (key: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-grow="${CSS.escape(key)}"]`);

// the window on top is the one that opens or closes
const dialog = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')].at(-1) ?? null;

const overlay = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-overlay"]')].at(-1) ?? null;

function morph(
  from: () => HTMLElement | null,
  to: () => HTMLElement | null,
  update: () => void,
  leaving: () => readonly (HTMLElement | null)[] = () => [],
): void {
  const source = from();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!source || calm || !("startViewTransition" in document)) {
    update();
    return;
  }
  const root = document.documentElement;
  // the window must not play its own entrance on top of the growth
  root.dataset["growing"] = "";
  source.style.viewTransitionName = NAME;
  let target: HTMLElement | null = null;
  const transition = document.startViewTransition(async () => {
    source.style.viewTransitionName = "";
    const gone = leaving();
    flushSync(update);
    // what closes is out of the picture at once, however long it takes to leave the page
    for (const element of gone) if (element) element.style.display = "none";
    // a window mounts its content one tick after it is asked for
    await new Promise((resolve) => setTimeout(resolve, 0));
    target = to();
    if (target) target.style.viewTransitionName = NAME;
  });
  void transition.finished.finally(() => {
    delete root.dataset["growing"];
    source.style.viewTransitionName = "";
    if (target) target.style.viewTransitionName = "";
  });
}

/** The card marked `data-grow={key}` becomes the window that `update` opens */
export const growOpen = (key: string, update: () => void): void =>
  morph(() => card(key), dialog, update);

/** The window goes back into its card; without one on the page it just closes */
export const growClose = (key: string, update: () => void): void =>
  morph(
    () => (card(key) ? dialog() : null),
    () => card(key),
    update,
    () => [dialog(), overlay()],
  );
