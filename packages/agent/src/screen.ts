import { z } from "zod";

const ScreenPart = z.object({ type: z.literal("screen"), path: z.string() });

/** The screen of the hub the owner had open when writing from the panel beside it */
export function screenPathOf(parts: unknown): string | null {
  if (!Array.isArray(parts)) return null;
  const found = parts.map((part) => ScreenPart.safeParse(part)).find((part) => part.success);
  return found?.success ? found.data.path : null;
}

export function screenNote(parts: unknown): string {
  const path = screenPathOf(parts);
  if (path === null) return "";
  const [, section, slug, item] = path.split("/");
  const open =
    section === "m" && slug && item ? `; the item ${item} of the module ${slug} was open` : "";
  return `[written beside the screen ${path} of the hub${open}]`;
}
