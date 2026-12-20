import { z } from "zod";

const Id = z.guid();

/** the ids among these that a uuid column can be asked for, the rest name nothing */
export const uuidsOf = (ids: readonly string[]): string[] =>
  ids.filter((id) => Id.safeParse(id).success);
