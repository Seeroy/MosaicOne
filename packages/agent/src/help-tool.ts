import { toLocale } from "@mosaic/i18n";
import { z } from "zod";
import type { FaqItem } from "@mosaic/sdk";
import type { HelpEntry } from "./core-help.ts";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";
import type { ToolHost } from "./ports.ts";

const questionsIn = (faq: readonly FaqItem[], locale: string) => {
  const language = toLocale(locale);
  return faq.map((item) => ({ question: item.q[language], answer: item.a[language] }));
};

/** the prompt holds only the start of each guide, this returns the whole thing */
export function createHelpTool(
  modules: Pick<ToolHost, "skills">,
  sections: readonly HelpEntry[],
): CoreTool {
  return defineCoreTool({
    name: "get_help",
    label: { ru: "Справка о хабе", en: "Help about the hub" },
    description: `Read how a part of the hub works: its guide and common questions. Call it before you explain what the hub can do or where a setting is, and do not invent screens. \`module\` is a section of the hub (${sections.map((section) => section.slug).join(", ")}) or the slug of an installed module.`,
    kind: "read",
    input: z.object({ module: z.string().trim().min(1).max(40) }),
    run: async ({ module }, context) => {
      const section = sections.find((item) => item.slug === module);
      if (section)
        return { module, guide: section.text, faq: questionsIn(section.faq, context.locale) };
      const skills = modules.skills?.() ?? [];
      const found = skills.find((skill) => skill.slug === module);
      if (found)
        return {
          module,
          guide: found.text,
          ...(found.faq && { faq: questionsIn(found.faq, context.locale) }),
        };
      const known = [...sections, ...skills].map((item) => item.slug);
      return { error: `No guide for ${module}. There are guides for: ${known.join(", ")}` };
    },
  });
}
