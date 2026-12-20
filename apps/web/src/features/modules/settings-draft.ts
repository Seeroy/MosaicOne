import type { ModuleSettingsForm } from "@mosaic/api-client";
import { z } from "zod";

/** null forgets the saved value */
export type Draft = Record<string, string | number | boolean | string[] | null>;

type Fields = ModuleSettingsForm["fields"];

/** Text numbers become numbers, an emptied field is forgotten */
export function changesOf(fields: Fields, draft: Draft): Draft {
  const changes: Draft = {};
  for (const field of fields) {
    const value = draft[field.key];
    if (value === undefined) continue;
    if (value === "") {
      // an empty secret field keeps the secret, forgetting has its own button
      if (field.type !== "secret") changes[field.key] = null;
      continue;
    }
    changes[field.key] =
      field.type === "number" && typeof value === "string" && Number.isFinite(Number(value))
        ? Number(value)
        : value;
  }
  return changes;
}

const Refusal = z.object({ errors: z.array(z.object({ path: z.string() })) });

/** Field names from problem+json paths, its English messages are not shown */
export function invalidKeys(error: unknown): string[] {
  const parsed = Refusal.safeParse(error);
  if (!parsed.success) return [];
  return parsed.data.errors
    .filter((item) => item.path.startsWith("values."))
    .map((item) => item.path.slice("values.".length));
}

export type Field = ModuleSettingsForm["fields"][number];
