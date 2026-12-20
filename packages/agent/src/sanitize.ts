// model text may carry prompt injection, so markup that renders as active is cut for such channels
const MAX_LENGTH = 6000;
const SAFE_TAGS = new Set(["u", "ins", "sub", "sup", "mark", "tg-spoiler", "details", "summary"]);

export function sanitizeModelMarkdown(text: string): string {
  let result = text
    // media blocks ![](...)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    // links [text](url) stay as text only
    .replace(/\[([^\]]+)\]\((?:[^)]*)\)/g, "$1")
    // html tags except safe formatting ones
    .replace(/<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi, (tag, name: string) => {
      if (!SAFE_TAGS.has(name.toLowerCase())) return "";
      // attributes of allowed tags go too
      return tag.startsWith("</")
        ? `</${name}>`
        : name.toLowerCase() === "details" && /\bopen\b/.test(tag)
          ? "<details open>"
          : `<${name}>`;
    })
    .trim();
  if (result.length > MAX_LENGTH) result = `${result.slice(0, MAX_LENGTH)}...`;
  return result;
}
