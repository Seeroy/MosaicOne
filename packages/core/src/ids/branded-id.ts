import { z } from "zod";

declare const brand: unique symbol;

/** A string id that the type checker refuses to mix with ids of other entities */
export type Branded<Name extends string> = string & { readonly [brand]: Name };

export type UserId = Branded<"UserId">;

/** Zod schema for a brand: validates as uuid, narrows without a cast at the call site */
export function brandedUuid<Name extends string>(name: Name): z.ZodType<Branded<Name>, string> {
  return z.uuid({ error: `not a valid ${name}` }).transform((value) => toBrand<Name>(value));
}

// the only place a plain string becomes a branded one, after the uuid check above
function toBrand<Name extends string>(value: string): Branded<Name> {
  // oxlint-disable-next-line typescript/consistent-type-assertions
  return value as Branded<Name>;
}

export const UserIdSchema = brandedUuid("UserId");
