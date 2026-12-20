const CYRILLIC: Readonly<Record<string, string>> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};
const MAX_SLUG = 60;

const slugOf = (title: string): string =>
  [...title.toLowerCase()]
    .map((char) => CYRILLIC[char] ?? char)
    .join("")
    .normalize("NFKD")
    .replaceAll(/\p{M}+/gu, "")
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/, "") || "project";

/** `projects/<name>.md` for a new project: memory paths are Latin, and a taken one gets a number */
export function projectMemoryPath(title: string, taken: ReadonlySet<string>): string {
  const slug = slugOf(title);
  let path = `projects/${slug}.md`;
  for (let n = 2; taken.has(path); n += 1) path = `projects/${slug}-${n}.md`;
  return path;
}
