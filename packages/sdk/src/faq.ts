import { z } from "zod";

const Localized = z.strictObject({ ru: z.string().min(1), en: z.string().min(1) });

/** `faq.json`: the questions a module (or a section of the hub) answers, in both languages of the interface */
export const FaqSchema = z.strictObject({
  items: z.array(z.strictObject({ q: Localized, a: Localized })).min(1),
});

export type FaqItem = z.output<typeof FaqSchema>["items"][number];

/** What an installed module tells the agent about itself: its guide and its common questions */
export interface ModuleGuide {
  slug: string;
  /** `SKILL.md`; empty when the module has only questions */
  text: string;
  faq?: readonly FaqItem[] | undefined;
}
