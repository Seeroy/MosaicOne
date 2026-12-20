export const MEMORY_QUESTIONS = [
  { key: "name", file: "about-me.md" },
  { key: "work", file: "about-me.md" },
  { key: "city", file: "about-me.md" },
  { key: "interests", file: "about-me.md" },
  { key: "style", file: "about-me.md" },
  { key: "day", file: "routines.md" },
  { key: "week", file: "routines.md" },
] as const;

export type MemoryQuestion = (typeof MEMORY_QUESTIONS)[number]["key"];
export type MemoryFilePath = (typeof MEMORY_QUESTIONS)[number]["file"];

export interface MemoryDraft {
  path: MemoryFilePath;
  content: string;
}

/** Files without answers are skipped, existing text stays above new sections */
export function composeDrafts(
  answers: Partial<Record<MemoryQuestion, string>>,
  headings: Record<MemoryQuestion, string>,
  titles: Record<MemoryFilePath, string>,
  existing: Partial<Record<MemoryFilePath, string>> = {},
): MemoryDraft[] {
  const paths = [...new Set(MEMORY_QUESTIONS.map((question) => question.file))];
  return paths.flatMap((path) => {
    const sections = MEMORY_QUESTIONS.filter((question) => question.file === path).flatMap(
      (question) => {
        const answer = answers[question.key]?.trim();
        return answer ? [`## ${headings[question.key]}\n\n${answer}`] : [];
      },
    );
    if (sections.length === 0) return [];
    const head = existing[path]?.trim() || `# ${titles[path]}`;
    return [{ path, content: `${[head, ...sections].join("\n\n")}\n` }];
  });
}
