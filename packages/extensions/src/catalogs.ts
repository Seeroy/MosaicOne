/** Public repositories that keep one skill per folder under `skills/`, each checked by hand (ADR-0062) */
import { z } from "zod";

export interface Catalog {
  owner: string;
  repo: string;
  ref: string;
  folder: string;
}

export const CatalogIdSchema = z.enum(["anthropics", "huggingface", "vercel"]);
export type CatalogId = z.output<typeof CatalogIdSchema>;

export const SKILL_CATALOGS = {
  anthropics: { owner: "anthropics", repo: "skills", ref: "main", folder: "skills" },
  huggingface: { owner: "huggingface", repo: "skills", ref: "main", folder: "skills" },
  vercel: { owner: "vercel-labs", repo: "agent-skills", ref: "main", folder: "skills" },
} as const satisfies Record<CatalogId, Catalog>;

export const repositoryOf = (id: CatalogId): string =>
  `${SKILL_CATALOGS[id].owner}/${SKILL_CATALOGS[id].repo}`;
