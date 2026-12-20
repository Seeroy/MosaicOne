const LENGTH = 120;

/** for the list of chats: links keep their words, the rest of Markdown goes */
export function previewOf(text: string | undefined): string | null {
  const plain = (text ?? "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~#>|]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain === "") return null;
  return plain.length > LENGTH ? `${plain.slice(0, LENGTH - 3).trimEnd()}...` : plain;
}
