import { AppError, CommonErrors, type Database } from "@mosaic/core";
import type { LinkableRecord, OwnerContext, PointedRef } from "@mosaic/sdk";
import { LinkErrors } from "./errors.ts";
import { linkedTo, orderedPair, otherEnd, sameRecord } from "./pair.ts";
import type { LinkableSource, LinkKind } from "./source.ts";

export const MAX_LINKS_PER_RECORD = 100;
const MAX_ID = 200;

/** What stands at the other end of a link now: the core keeps no copy of it */
export type LinkedRecord = { linkId: string; ref: PointedRef } & (
  | { state: "ok"; kind: LinkKind; record: LinkableRecord; path: string | null }
  /** its module answers and has no such record any more */
  | { state: "gone"; kind: LinkKind }
  /** its module is off, removed or did not answer */
  | { state: "unavailable" }
);

export interface FoundRecord {
  ref: PointedRef;
  record: LinkableRecord;
  path: string | null;
}

export interface LinkCandidates {
  groups: Array<{ kind: LinkKind; records: FoundRecord[] }>;
  /** kinds whose module did not answer */
  failed: LinkKind[];
}

export interface AddedLink {
  linkId: string;
  /** false: the two were linked already */
  created: boolean;
  from: FoundRecord;
  to: FoundRecord;
}

/** which kinds the caller may see at all; a token limited to some modules sees theirs only */
export type SeesKind = (kind: LinkKind | undefined) => boolean;

export interface RecordLinks {
  kinds(): LinkKind[];
  /** the record itself; one that is not there or not the owner's is NOT_FOUND */
  record(ref: PointedRef, context: OwnerContext): Promise<FoundRecord>;
  related(ref: PointedRef, context: OwnerContext): Promise<LinkedRecord[]>;
  /** what may still be linked to the record */
  candidates(
    ref: PointedRef,
    request: { query: string; limit: number },
    context: OwnerContext,
  ): Promise<LinkCandidates>;
  add(from: PointedRef, to: PointedRef, context: OwnerContext): Promise<AddedLink>;
  /** puts back a link the owner just had, even if one of its records is gone by now */
  restore(userId: string, from: PointedRef, to: PointedRef): Promise<void>;
  /** the ends of a link of the owner; works for records that are gone */
  ends(linkId: string): Promise<[PointedRef, PointedRef] | null>;
  remove(linkId: string): Promise<[PointedRef, PointedRef]>;
  /** the link of two records, whichever way round it was made; null when there is none */
  between(one: PointedRef, other: PointedRef): Promise<string | null>;
}

const notFound = (ref: PointedRef): AppError =>
  new AppError(CommonErrors.NOT_FOUND, { detail: `No record ${ref.type} ${ref.id}` });

export function createRecordLinks(
  prisma: Pick<Database, "recordLink">,
  source: LinkableSource,
  sees: SeesKind = () => true,
): RecordLinks {
  const kinds = (): LinkKind[] => source.linkKinds().filter(sees);

  const found = (ref: PointedRef, shown: LinkableRecord): FoundRecord => ({
    ref,
    record: shown,
    path: source.linkOf(ref),
  });

  async function record(ref: PointedRef, context: OwnerContext): Promise<FoundRecord> {
    if (ref.id.length > MAX_ID || !kinds().some((kind) => kind.type === ref.type)) {
      throw notFound(ref);
    }
    const records = await source.resolveRecords(ref.type, { ...context, ids: [ref.id] });
    if (records === null) throw new AppError(LinkErrors.LINK_SOURCE_FAILED);
    const [first] = records;
    if (!first) throw notFound(ref);
    return found(ref, first);
  }

  const rowsOf = (ref: PointedRef) =>
    prisma.recordLink.findMany({ where: linkedTo(ref), orderBy: { id: "asc" } });

  async function between(one: PointedRef, other: PointedRef): Promise<string | null> {
    const row = await prisma.recordLink.findFirst({ where: orderedPair(one, other) });
    return row?.id ?? null;
  }

  async function store(userId: string, from: PointedRef, to: PointedRef): Promise<boolean> {
    // two requests at once: the unique pair lets one of them create the row
    const { count } = await prisma.recordLink.createMany({
      data: [{ userId, ...orderedPair(from, to) }],
      skipDuplicates: true,
    });
    return count > 0;
  }

  async function ends(linkId: string): Promise<[PointedRef, PointedRef] | null> {
    const row = await prisma.recordLink.findFirst({ where: { id: linkId } });
    if (!row) return null;
    const pair: [PointedRef, PointedRef] = [
      { type: row.aType, id: row.aId },
      { type: row.bType, id: row.bId },
    ];
    const known = source.linkKinds();
    return pair.every((ref) => sees(known.find((kind) => kind.type === ref.type))) ? pair : null;
  }

  return {
    kinds,
    record,
    between,
    ends,
    async related(ref, context) {
      await record(ref, context);
      const links = (await rowsOf(ref)).map((row) => ({ linkId: row.id, ref: otherEnd(row, ref) }));
      const known = source.linkKinds();
      const types = [...new Set(links.map((link) => link.ref.type))];
      const resolved = new Map(
        await Promise.all(
          types.map(async (type) => {
            const ids = links.filter((link) => link.ref.type === type).map((link) => link.ref.id);
            return [type, await source.resolveRecords(type, { ...context, ids })] as const;
          }),
        ),
      );
      return links.flatMap((link): LinkedRecord[] => {
        const kind = known.find((candidate) => candidate.type === link.ref.type);
        if (!sees(kind)) return [];
        const records = resolved.get(link.ref.type);
        if (!kind || !records) return [{ ...link, state: "unavailable" }];
        const match = records.find((candidate) => candidate.id === link.ref.id);
        return match
          ? [{ ...link, state: "ok", kind, record: match, path: source.linkOf(link.ref) }]
          : [{ ...link, state: "gone", kind }];
      });
    },
    async candidates(ref, { query, limit }, context) {
      await record(ref, context);
      const taken = [ref, ...(await rowsOf(ref)).map((row) => otherEnd(row, ref))];
      const answers = await Promise.all(
        kinds().map(async (kind) => {
          const excluded = taken.filter((other) => other.type === kind.type).length;
          const records = await source.searchRecords(kind.type, {
            ...context,
            query,
            limit: limit + excluded,
          });
          return { kind, records };
        }),
      );
      return {
        groups: answers.flatMap(({ kind, records }) => {
          const free = (records ?? [])
            .map((item) => found({ type: kind.type, id: item.id }, item))
            .filter((item) => !taken.some((other) => sameRecord(other, item.ref)))
            .slice(0, limit);
          return free.length > 0 ? [{ kind, records: free }] : [];
        }),
        failed: answers.flatMap(({ kind, records }) => (records === null ? [kind] : [])),
      };
    },
    async add(from, to, context) {
      if (sameRecord(from, to)) throw new AppError(LinkErrors.LINK_SELF);
      const [first, second] = await Promise.all([record(from, context), record(to, context)]);
      const existing = await between(from, to);
      if (existing) return { linkId: existing, created: false, from: first, to: second };
      for (const ref of [from, to]) {
        if ((await prisma.recordLink.count({ where: linkedTo(ref) })) >= MAX_LINKS_PER_RECORD) {
          throw new AppError(LinkErrors.LINK_LIMIT, { params: { limit: MAX_LINKS_PER_RECORD } });
        }
      }
      const created = await store(context.userId, from, to);
      const linkId = await between(from, to);
      if (!linkId) throw notFound(to);
      return { linkId, created, from: first, to: second };
    },
    async restore(userId, from, to) {
      await store(userId, from, to);
    },
    async remove(linkId) {
      const pair = await ends(linkId);
      if (!pair) {
        throw new AppError(CommonErrors.NOT_FOUND, { detail: `No link ${linkId}` });
      }
      // deleteMany: a link removed meanwhile is the state that was asked for
      await prisma.recordLink.deleteMany({ where: { id: linkId } });
      return pair;
    },
  };
}
