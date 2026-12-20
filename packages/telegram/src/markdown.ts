import { withoutAppLinks } from "@mosaic/renderer";
import { escapeHtml } from "./texts.ts";

/** Telegram refuses a message over 4096 characters; a margin is left for what the markup adds back */
export const MESSAGE_LIMIT = 4000;

const FENCE = /^```/;
const HEADING = /^#{1,6}\s+(.*)$/;
const BULLET = /^(\s*)[-*]\s+/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/;

function inline(line: string): string {
  // code spans first: nothing inside them is formatted
  return line
    .split(/(`[^`\n]+`)/)
    .map((part, index) => {
      if (index % 2 === 1) return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      // a path of the app means nothing to Telegram, its button goes under the answer
      return escapeHtml(withoutAppLinks(part))
        .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
        .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>")
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>")
        .replace(
          /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
          (_match, label: string, url: string) =>
            `<a href="${url.replaceAll('"', "&quot;")}">${label}</a>`,
        );
    })
    .join("");
}

/** A pipe table as aligned plain text: Telegram has no tables, a <pre> block keeps the columns */
function table(rows: string[]): string {
  const cells = rows
    .filter((row) => !TABLE_RULE.test(row))
    .map((row) =>
      row
        .trim()
        .replace(/^\||\|$/g, "")
        .split(/(?<!\\)\|/)
        .map((cell) => cell.replaceAll("\\|", "|").trim()),
    )
    // a blank header is how a two-column list of facts is written
    .filter((row, index) => !(index === 0 && row.every((cell) => cell === "")));
  const widths = cells.reduce<number[]>((acc, row) => {
    row.forEach((cell, column) => {
      acc[column] = Math.max(acc[column] ?? 0, cell.length);
    });
    return acc;
  }, []);
  const lines = cells.map((row) =>
    row
      .map((cell, column) => cell.padEnd(widths[column] ?? 0))
      .join("  ")
      .trimEnd(),
  );
  return `<pre>${escapeHtml(lines.join("\n"))}</pre>`;
}

/** unfinished markup from a stream stays literal, an unclosed code fence runs to the end */
export function markdownToHtml(markdown: string): string {
  const out: string[] = [];
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (FENCE.test(line)) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !FENCE.test(lines[index] ?? "")) {
        code.push(lines[index] ?? "");
        index += 1;
      }
      out.push(`<pre>${escapeHtml(code.join("\n"))}</pre>`);
      continue;
    }
    if (TABLE_ROW.test(line)) {
      const rows = [line];
      while (TABLE_ROW.test(lines[index + 1] ?? "")) {
        index += 1;
        rows.push(lines[index] ?? "");
      }
      out.push(table(rows));
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      out.push(`<b>${inline(heading[1] ?? "")}</b>`);
      continue;
    }
    out.push(inline(line.replace(BULLET, "$1• ")));
  }
  return out.join("\n");
}

/** The text with every mark of the markdown removed, for the retry when Telegram cannot parse the HTML */
export const markdownToPlain = (markdown: string): string =>
  withoutAppLinks(markdown)
    .replace(/```[^\n]*\n?/g, "")
    .replace(/(\*\*|`)/g, "");

// a closing line this short, such as a footer with its own markup, goes whole into the next message
const FOOTER_LENGTH = 300;

/** Cuts at a paragraph, then a line, then a space, so a long answer is several readable messages */
export function splitMessage(text: string, limit: number = MESSAGE_LIMIT): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > limit) {
    const window = rest.slice(0, limit);
    const cut = Math.max(
      window.lastIndexOf("\n\n"),
      window.lastIndexOf("\n"),
      window.lastIndexOf(" "),
    );
    const last = rest.lastIndexOf("\n");
    const inFooter = last > 0 && cut > last && rest.length - last <= FOOTER_LENGTH;
    const at = inFooter ? last : cut > limit / 2 ? cut : limit;
    parts.push(rest.slice(0, at).trimEnd());
    rest = rest.slice(at).trimStart();
  }
  if (rest !== "") parts.push(rest);
  return parts.length > 0 ? parts : [""];
}
