import type { PointedRef } from "@mosaic/sdk";

export interface LinkEnds {
  aType: string;
  aId: string;
  bType: string;
  bId: string;
}

export const sameRecord = (one: PointedRef, other: PointedRef): boolean =>
  one.type === other.type && one.id === other.id;

const before = (one: PointedRef, other: PointedRef): boolean =>
  one.type === other.type ? one.id < other.id : one.type < other.type;

/** a link has no direction, so its two records are always stored the same way round */
export function orderedPair(one: PointedRef, other: PointedRef): LinkEnds {
  const [a, b] = before(one, other) ? [one, other] : [other, one];
  return { aType: a.type, aId: a.id, bType: b.type, bId: b.id };
}

/** the filter of every link of a record */
export const linkedTo = ({ type, id }: PointedRef): { OR: Array<Partial<LinkEnds>> } => ({
  OR: [
    { aType: type, aId: id },
    { bType: type, bId: id },
  ],
});

export const otherEnd = (ends: LinkEnds, from: PointedRef): PointedRef =>
  ends.aType === from.type && ends.aId === from.id
    ? { type: ends.bType, id: ends.bId }
    : { type: ends.aType, id: ends.aId };
