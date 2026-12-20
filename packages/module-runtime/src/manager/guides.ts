import { join } from "node:path";
import { type FaqItem, FaqSchema, type ModuleGuide } from "@mosaic/sdk";
import { Logger } from "@nestjs/common";

const MAX_SKILL_BYTES = 8 * 1024;
const MAX_FAQ_BYTES = 32 * 1024;

async function readBounded(
  slug: string,
  dir: string,
  relative: string | undefined,
  limit: number,
): Promise<string | null> {
  if (!relative) return null;
  const file = Bun.file(join(dir, relative));
  if (!(await file.exists())) return null;
  if (file.size <= limit) return (await file.text()).trim();
  new Logger(`mod:${slug}`).warn(`${relative} is larger than ${limit} bytes`);
  return null;
}

function parseFaq(slug: string, path: string | undefined, text: string): FaqItem[] | undefined {
  try {
    return FaqSchema.parse(JSON.parse(text)).items;
  } catch (error: unknown) {
    new Logger(`mod:${slug}`).warn(`${path} is not a valid FAQ: ${String(error)}`);
    return undefined;
  }
}

/** a missing, huge or broken file is only logged, help is no reason to refuse a working module */
export async function loadGuide(
  slug: string,
  dir: string,
  files: { skill?: string | undefined; faq?: string | undefined },
): Promise<ModuleGuide | null> {
  const text = await readBounded(slug, dir, files.skill, MAX_SKILL_BYTES);
  const questions = await readBounded(slug, dir, files.faq, MAX_FAQ_BYTES);
  const faq = questions === null ? undefined : parseFaq(slug, files.faq, questions);
  if (text === null && !faq) return null;
  return { slug, text: text ?? "", ...(faq && { faq }) };
}
