const MAX_TAGS = 20;

/** `#Дом ` and `дом` are one tag: lowercase, without the leading marks, each once */
export const cleanTags = (tags: readonly string[]): string[] =>
  [
    ...new Set(
      tags.map((tag) =>
        tag
          .replace(/^[#\s]+/, "")
          .trim()
          .toLowerCase(),
      ),
    ),
  ]
    .filter((tag) => tag !== "")
    .slice(0, MAX_TAGS);
