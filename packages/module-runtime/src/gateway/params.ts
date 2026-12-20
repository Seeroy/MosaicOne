import { z } from "zod";

export const UserId = z.uuid();
export const Key = z.string().min(1).max(200);
export const AutomationKey = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/)
  .max(80);
export const Json = z.json();
export const JsonObjectSchema = z.record(z.string(), z.json());
export const FileName = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,60}$/, "lowercase letters, digits, dashes");
export const SharedPath = z
  .string()
  .max(200)
  .regex(/^[a-z0-9][a-z0-9/_.-]*\.md$/, "a Markdown path like about-me.md")
  .refine((path) => !path.includes(".."), "no ..")
  // the private files of modules are theirs alone, whatever the shared grant
  .refine((path) => !path.startsWith("modules/"), "modules/ is not shared");
export const Ref = z.object({ type: z.string().min(1).max(60), id: z.string().min(1).max(200) });
