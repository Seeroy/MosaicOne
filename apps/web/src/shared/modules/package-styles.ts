const MARK = "data-mosaic-bundle";

const sheets = (): HTMLStyleElement[] => [
  ...document.head.querySelectorAll<HTMLStyleElement>(`style[${MARK}]`),
];

/** one sheet per package: a newer bundle takes the place of the older one */
export function applyPackageStyles(slug: string, url: string, css: string): void {
  let present = false;
  for (const sheet of sheets()) {
    if (sheet.dataset["mosaicSlug"] !== slug) continue;
    if (sheet.getAttribute(MARK) === url) present = true;
    else sheet.remove();
  }
  if (present) return;
  const sheet = document.createElement("style");
  sheet.setAttribute(MARK, url);
  sheet.dataset["mosaicSlug"] = slug;
  sheet.textContent = css;
  document.head.append(sheet);
}

/** drops the sheets of bundles the hub no longer serves: removed, switched off or upgraded packages */
export function keepPackageStyles(urls: ReadonlySet<string>): void {
  for (const sheet of sheets()) {
    if (!urls.has(sheet.getAttribute(MARK) ?? "")) sheet.remove();
  }
}
