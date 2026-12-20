import { withoutAppLinks } from "@mosaic/renderer";

/** rich markdown reads HTML, media and formulas, so outside code they are defused to block fake buttons and fetches */

const FENCE = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/;
// our own buttons never come from markdown, so one inside code is broken up too, in case the client reads it anyway
const OWN_TAG = /<(?=\/?tg-)/gi;

const defused = (code: string): string => code.replace(OWN_TAG, "<​");

// a path of the app is no address for Telegram, its button goes under the answer instead
const plain = (text: string): string =>
  withoutAppLinks(text).replaceAll("<", "&lt;").replaceAll("![", "[").replaceAll("$", "&#36;");

/** The run of backticks that closes a code span of this length, or -1 */
function closing(line: string, from: number, length: number): number {
  const runs = /`+/g;
  runs.lastIndex = from;
  for (let run = runs.exec(line); run; run = runs.exec(line))
    if (run[0].length === length) return run.index;
  return -1;
}

/** One line outside a fence: code spans stay as they are, everything else is made harmless */
function inline(line: string): string {
  let out = "";
  let done = 0;
  const runs = /`+/g;
  for (let run = runs.exec(line); run; run = runs.exec(line)) {
    // an escaped backtick opens nothing
    const slashes = /\\*$/.exec(line.slice(0, run.index))?.[0].length ?? 0;
    if (slashes % 2 === 1) continue;
    const end = closing(line, runs.lastIndex, run[0].length);
    if (end === -1) continue;
    const after = end + run[0].length;
    out += plain(line.slice(done, run.index)) + defused(line.slice(run.index, after));
    done = after;
    runs.lastIndex = after;
  }
  return out + plain(line.slice(done));
}

export function richMarkdown(markdown: string): string {
  let fence: string | null = null;
  return markdown
    .replaceAll("\r\n", "\n")
    .split("\n")
    .map((line) => {
      const mark = FENCE.exec(line)?.[1];
      if (fence === null) {
        if (mark === undefined) return inline(line);
        fence = mark;
        return defused(line);
      }
      const closes = mark !== undefined && mark.startsWith(fence) && line.trim() === mark;
      if (closes) fence = null;
      return defused(line);
    })
    .join("\n");
}
