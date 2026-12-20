/** Only in-app paths and http(s) addresses are followed; anything else (javascript:, data:) is shown as text */
export function isSafeLink(to: string): boolean {
  return to.startsWith("/") || /^https?:\/\//i.test(to);
}
