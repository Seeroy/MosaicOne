export const FORMATS = [
  "bold",
  "italic",
  "heading",
  "list",
  "check",
  "quote",
  "link",
  "code",
] as const;
export type Format = (typeof FORMATS)[number];

export interface Selection {
  text: string;
  start: number;
  end: number;
}

/** Applies a button of the toolbar to the selected part of a Markdown text and says what to select next */
export function applyFormat({ text, start, end }: Selection, format: Format): Selection {
  const picked = text.slice(start, end);
  const wrap = (open: string, close: string): Selection => ({
    text: `${text.slice(0, start)}${open}${picked}${close}${text.slice(end)}`,
    start: start + open.length,
    end: end + open.length,
  });
  // a line mark goes to the start of every line the selection touches
  const lines = (mark: string): Selection => {
    const from = text.lastIndexOf("\n", start - 1) + 1;
    const marked = text
      .slice(from, end)
      .split("\n")
      .map((line) => `${mark}${line}`)
      .join("\n");
    return {
      text: `${text.slice(0, from)}${marked}${text.slice(end)}`,
      start: start + mark.length,
      end: from + marked.length,
    };
  };

  switch (format) {
    case "bold":
      return wrap("**", "**");
    case "italic":
      return wrap("_", "_");
    case "heading":
      return lines("## ");
    case "list":
      return lines("- ");
    case "check":
      return lines("- [ ] ");
    case "quote":
      return lines("> ");
    case "link":
      return wrap("[", "](https://)");
    case "code":
      return picked.includes("\n") ? wrap("```\n", "\n```") : wrap("`", "`");
    default:
      return format satisfies never;
  }
}
