// a definition is read across the whole text, and raw HTML may swallow the lines under it
const ACROSS = /^[ \t]*(?:(?:>|[-+*]|\d{1,9}[.)])[ \t]*)*(?:\[(?:\\.|[^\\\]])+\]:|<[a-z/!?])/i;
// quote and list markers may stand before the fence they hold
const FENCE = /^([ \t]*(?:(?:>|[-+*]|\d{1,9}[.)])[ \t]*)*)(`{3,}|~{3,})([^\r]*)\r?$/;
// an indented line or a list item may carry on what stands above the blank line
const CARRIES_ON = /^(?:[ \t]|[-+*](?:[ \t]|$)|\d{1,9}[.)](?:[ \t]|$))/;

interface Fence {
  mark: string;
  /** what stands before the fence on its line */
  lead: string;
  /** whether a line still stands inside the quote or the list item that holds the fence */
  holds: (line: string) => boolean;
}

function opened(line: string): Fence | null {
  const [, lead = "", mark = "", info = ""] = FENCE.exec(line) ?? [];
  if (!mark || (mark.startsWith("`") && info.includes("`"))) return null;
  const holds = lead.includes(">")
    ? (next: string): boolean => /^[ \t]*>/.test(next)
    : (next: string): boolean =>
        next.trim() === "" || next.length - next.trimStart().length >= lead.length;
  return { mark, lead, holds };
}

/** `unsure` for a mark indented so far that only the list around it could tell */
function closing(line: string, { mark, lead }: Fence): "yes" | "no" | "unsure" {
  const bare = lead.includes(">") ? line.replace(/^(?:[ \t]*>)+ ?/, "") : line;
  const [, indent = "", found] = /^([ \t]*)(`{3,}|~{3,})\s*$/.exec(bare) ?? [];
  if (found === undefined || found[0] !== mark[0] || found.length < mark.length) return "no";
  if (indent.length < 4 && !indent.includes("\t")) return "yes";
  return lead === "" ? "no" : "unsure";
}

/** Cuts Markdown only where the parts read the same apart as together, so a growing text changes only the last */
export function markdownBlocks(source: string): string[] {
  const blocks: string[] = [];
  const lines = source.split("\n");
  let from = 0;
  let fence: Fence | null = null;
  let blank = false;
  for (const [at, line] of lines.entries()) {
    const empty = line.trim() === "";
    if (fence) {
      // a fence left without being closed reads in more ways than are worth telling apart
      if (!fence.holds(line)) return [source];
      const end = closing(line, fence);
      if (end === "unsure") return [source];
      if (end === "yes") fence = null;
      continue;
    }
    if (ACROSS.test(line)) return [source];
    if (blank && !empty && !CARRIES_ON.test(line)) {
      blocks.push(lines.slice(from, at).join("\n"));
      from = at;
    }
    blank = empty;
    fence = opened(line);
  }
  blocks.push(lines.slice(from).join("\n"));
  return blocks;
}
