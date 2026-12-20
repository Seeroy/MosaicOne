import type { LinkKind } from "@mosaic/agent";
import {
  type LinkableRecord,
  type LinkableResolveRequest,
  type LinkableSearchRequest,
  refType,
} from "@mosaic/sdk";
import type { ModuleContribution } from "../contributions.ts";
import type { ModuleInstance } from "../instance.ts";
import { inTime } from "./in-time.ts";

type Active = (slug: string) => ModuleInstance;

const TEXT_LIMIT = 300;

const clip = (text: string): string =>
  text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT - 3)}...` : text;

const bounded = ({ id, title, subtitle, muted }: LinkableRecord): LinkableRecord => ({
  id,
  title: clip(title),
  ...(subtitle !== undefined && subtitle !== "" && { subtitle: clip(subtitle) }),
  ...(muted === true && { muted }),
});

export function linkKindsOf(contributions: readonly ModuleContribution[]): LinkKind[] {
  return contributions.flatMap(({ id, slug, name, tile, linkables }) =>
    linkables.map(({ entity, title, icon }) => ({
      type: refType(id, entity),
      slug,
      moduleName: name,
      tile,
      title,
      icon,
    })),
  );
}

async function ask(
  contributions: readonly ModuleContribution[],
  type: string,
  call: (slug: string, entity: string) => Promise<readonly LinkableRecord[]>,
): Promise<LinkableRecord[] | null> {
  for (const { id, slug, linkables } of contributions) {
    const kind = linkables.find(({ entity }) => refType(id, entity) === type);
    if (!kind) continue;
    try {
      return (await inTime(call(slug, kind.entity), "linkable records")).map(bounded);
    } catch {
      return null;
    }
  }
  return null;
}

export async function resolveOfModules(
  contributions: readonly ModuleContribution[],
  active: Active,
  type: string,
  request: LinkableResolveRequest,
): Promise<LinkableRecord[] | null> {
  const found = await ask(contributions, type, (slug, entity) =>
    active(slug).resolveLinkables(entity, request),
  );
  const asked = new Set(request.ids);
  return found?.filter((record) => asked.has(record.id)) ?? null;
}

export async function searchOfModules(
  contributions: readonly ModuleContribution[],
  active: Active,
  type: string,
  request: LinkableSearchRequest,
): Promise<LinkableRecord[] | null> {
  const found = await ask(contributions, type, (slug, entity) =>
    active(slug).searchLinkables(entity, request),
  );
  return found?.slice(0, request.limit) ?? null;
}
