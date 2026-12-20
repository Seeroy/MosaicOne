import { readFileSync } from "node:fs";
import { type FaqItem, FaqSchema } from "@mosaic/sdk";

// same two files a module has: an agent guide and a FAQ

export interface HelpEntry {
  slug: string;
  /** the guide: SKILL.md */
  text: string;
  faq: FaqItem[];
}

/** Reads `SKILL.md` and `faq.json` of a folder; a broken file fails at start, not in the middle of an answer */
export function loadHelp(slug: string, folder: URL): HelpEntry {
  const file = (name: string): string => readFileSync(new URL(name, folder), "utf8");
  return {
    slug,
    text: file("SKILL.md").trim(),
    faq: FaqSchema.parse(JSON.parse(file("faq.json"))).items,
  };
}

/** The sections of the core that live in this package; the calendar brings its own */
export const CORE_SECTIONS = [
  "account",
  "home",
  "chat",
  "projects",
  "memory",
  "artifacts",
  "jobs",
  "background",
  "automations",
  "notifications",
  "asks",
  "web",
  "ai",
  "appearance",
  "usage",
  "modules",
  "links",
  "security",
  "logs",
  "data",
  "telegram",
  "sharing",
] as const;

export const CORE_HELP: readonly HelpEntry[] = CORE_SECTIONS.map((slug) =>
  loadHelp(slug, new URL(`../help/${slug}/`, import.meta.url)),
);
