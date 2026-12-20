import type { KnowledgeQuery, KnowledgeRecord, SearchHit } from "@mosaic/sdk";
import type { ModuleContribution } from "../contributions.ts";
import type { ModuleInstance } from "../instance.ts";
import { inTime } from "./in-time.ts";

type Active = (slug: string) => ModuleInstance;

/** a failing or slow provider costs only its own hits */
export async function searchModules(
  contributions: readonly ModuleContribution[],
  active: Active,
  request: { userId: string; query: string; limit: number },
): Promise<Array<{ provider: string; slug: string; title: string; hits: SearchHit[] }>> {
  const asks = contributions.flatMap((contribution) =>
    contribution.searchProviders.map(async (provider) => {
      try {
        const hits = await inTime(active(contribution.slug).search(provider.id, request), "search");
        return {
          provider: `${contribution.slug}.${provider.id}`,
          slug: contribution.slug,
          title: provider.title,
          hits: hits.slice(0, request.limit),
        };
      } catch {
        return null;
      }
    }),
  );
  const groups = await Promise.all(asks);
  return groups.flatMap((group) => (group !== null && group.hits.length > 0 ? [group] : []));
}

/** a failing or slow provider adds nothing, the others still answer */
export async function knowledgeOfModules(
  contributions: readonly ModuleContribution[],
  active: Active,
  request: KnowledgeQuery,
): Promise<Array<{ slug: string; records: KnowledgeRecord[]; total: number }>> {
  const asks = contributions.flatMap((contribution) =>
    contribution.knowledgeProviders.map(async (id) => {
      try {
        const found = await inTime(active(contribution.slug).knowledge(id, request), "knowledge");
        return {
          slug: contribution.slug,
          records: found.records.slice(0, request.limit),
          total: found.total,
        };
      } catch {
        return null;
      }
    }),
  );
  const answers = await Promise.all(asks);
  return answers.flatMap((answer) => (answer !== null && answer.total > 0 ? [answer] : []));
}
