/** falls back to the start of the text when only something else matched */
export function snippetAround(text: string, query: string, radius = 60): string {
  const at = Math.max(0, text.toLowerCase().indexOf(query.toLowerCase()));
  const from = Math.max(0, at - radius);
  const cut = text.slice(from, at + query.length + radius);
  const line = cut.replace(/\s+/g, " ").trim();
  return `${from > 0 ? "..." : ""}${line}${from + cut.length < text.length ? "..." : ""}`;
}
