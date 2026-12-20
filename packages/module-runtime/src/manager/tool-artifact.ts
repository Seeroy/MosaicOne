import { z } from "zod";
import type { ArtifactsSink } from "../ctx/options.ts";

const Claimed = z.looseObject({ artifact: z.unknown() });
const Pointer = z.looseObject({ id: z.uuid() });

/** a tool answer may point at a file of its own module, any other pointer is dropped before a card is drawn */
export async function ownArtifactOnly(
  output: unknown,
  slug: string,
  userId: string,
  library: ArtifactsSink | undefined,
): Promise<unknown> {
  const claimed = Claimed.safeParse(output);
  if (!claimed.success || claimed.data.artifact === undefined) return output;
  const { artifact, ...rest } = claimed.data;
  const pointer = Pointer.safeParse(artifact);
  if (!pointer.success || !library) return rest;
  const found = await library.get(slug, userId, pointer.data.id).catch(() => null);
  if (!found) return rest;
  // the card says what the library says, not what the module claims
  const { id, title, kind, version } = found;
  return { ...rest, artifact: { id, title, kind, version } };
}
