/** An `ilike` pattern of text anywhere: `%` and `_` the owner types are letters, not wildcards */
export const likePattern = (text: string): string => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
