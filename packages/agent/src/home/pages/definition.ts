import { z } from "zod";
import { WidgetSourceSchema } from "../assembled/definition.ts";
import { WIDGET_LIMITS } from "../assembled/limits.ts";
import { canonical } from "../../canonical.ts";
import { PAGE_LIMITS } from "./limits.ts";

export const PageSourcesSchema = z
  .array(WidgetSourceSchema)
  .max(PAGE_LIMITS.sources)
  .refine((sources) => new Set(sources.map((source) => source.as)).size === sources.length, {
    message: "Two sources have the same name",
  });

/** carries no consent, that is a separate record only the owner writes (ADR-0055) */
export const HomePageSchema = z
  .object({
    id: z.string().regex(/^own\.[0-9a-f-]{36}$/),
    artifactId: z.uuid(),
    title: z.string().trim().min(1).max(WIDGET_LIMITS.titleChars),
    sources: PageSourcesSchema,
  })
  .meta({ id: "HomePageWidget" });

export type HomePage = z.output<typeof HomePageSchema>;

/** What the owner consents to, as one string: another tool, argument or name is another consent */
export const digestOf = (sources: HomePage["sources"]): string =>
  new Bun.CryptoHasher("sha256").update(canonical(sources)).digest("hex");
