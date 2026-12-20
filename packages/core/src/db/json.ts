import type { Prisma } from "@mosaic/db";
import { z } from "zod";

const TopLevel = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.record(z.string(), z.json()),
  z.array(z.json()),
]);

/** Anything that survives JSON.stringify becomes a value Prisma accepts, without a cast */
// a JSON column cannot hold a bare null, so it is wrapped
export const toJson = (value: unknown): Prisma.InputJsonValue =>
  TopLevel.parse(JSON.parse(JSON.stringify(value ?? { value: null })));
