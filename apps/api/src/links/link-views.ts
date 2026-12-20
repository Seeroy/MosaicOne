import type { FoundRecord, LinkedRecord, LinkKind } from "@mosaic/agent";
import type { z } from "zod";
import type { LinkedRecordSchema, LinkKindSchema } from "./links.schemas.ts";

export const kindView = ({
  type,
  slug,
  moduleName,
  tile,
  title,
  icon,
}: LinkKind): z.output<typeof LinkKindSchema> => ({
  type,
  module: { slug, name: moduleName },
  tile,
  title,
  icon,
});

export const foundView = ({ ref, record, path }: FoundRecord) => ({
  ...ref,
  title: record.title,
  ...(record.subtitle !== undefined && { subtitle: record.subtitle }),
  muted: record.muted === true,
  path,
});

export function linkedView(item: LinkedRecord): z.output<typeof LinkedRecordSchema> {
  const base = { linkId: item.linkId, ...item.ref };
  switch (item.state) {
    case "ok":
      return { ...base, ...foundView(item), state: "ok", kind: kindView(item.kind) };
    case "gone":
      return { ...base, state: "gone", kind: kindView(item.kind) };
    case "unavailable":
      return { ...base, state: "unavailable" };
    default:
      return item satisfies never;
  }
}
