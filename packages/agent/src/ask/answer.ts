import type { AskLink } from "./contract.ts";
import type { FindBook } from "./find-book.ts";

export const MAX_ANSWER_CHARS = 600;

const CITATION = /\[\s*(\d{1,3}(?:\s*[,;]\s*\d{1,3})*)\s*\]/g;
const MARKDOWN_LINK = /!?\[([^\]]*)\]\([^)]*\)/g;
const ADDRESS = /(?:\b(?:https?|ftp|file|javascript|data|mailto|tg):|\bwww\.)[^\s<>()[\]"']+/gi;
const APP_PATH =
  /(?<![\w/])\/(?:c|m|artifacts|calendar|memory|settings|chats|notifications)(?:[/?][^\s<>()[\]"']*)?/g;

/** an address stays as text only when the owner's data holds it letter for letter */
const keptIfShown =
  (book: FindBook) =>
  (found: string): string => {
    const address = found.replace(/[.,;:!?]+$/, "");
    return book.wasShown(address) ? found : found.slice(address.length);
  };

/** unknown source numbers and invented links are dropped, so an answer only cites what search returned */
export function composeAnswer(reply: string, book: FindBook): { text: string; links: AskLink[] } {
  const plain = reply
    .replace(MARKDOWN_LINK, (_whole, label: string) =>
      /^\s*\d+\s*$/.test(label) ? `[${label.trim()}]` : label,
    )
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(ADDRESS, keptIfShown(book))
    .replace(APP_PATH, "")
    .replace(/\*\*|`|^#{1,6}[ \t]+/gm, "");
  const cut = plain.length > MAX_ANSWER_CHARS ? `${plain.slice(0, MAX_ANSWER_CHARS)}...` : plain;
  const links: AskLink[] = [];
  const numberOf = (ref: number): number | undefined => {
    const found = book.get(ref);
    if (!found) return undefined;
    const at = links.findIndex((link) => link.path === found.path);
    if (at !== -1) return at + 1;
    links.push({ ...found, ref: links.length + 1 });
    return links.length;
  };
  const text = cut
    .replace(CITATION, (_whole, list: string) =>
      list
        .split(/[,;]/)
        .flatMap((item) => {
          const number = numberOf(Number(item));
          return number === undefined ? [] : [`[${number}]`];
        })
        .join(""),
    )
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return { text, links };
}
