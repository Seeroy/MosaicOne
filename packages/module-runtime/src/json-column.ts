import type { JsonValue } from "@mosaic/sdk";
import { Prisma } from "@mosaic/db";
import { z } from "zod";

const StoredValue = z.json();

/** parsed on the way out too, although only `ctx` writes the column */
export const jsonOf = (value: Prisma.JsonValue): JsonValue => StoredValue.parse(value);

/** A Json column takes a top-level null only as `JsonNull` */
export const columnOf = (value: JsonValue): Prisma.InputJsonValue | typeof Prisma.JsonNull =>
  value === null ? Prisma.JsonNull : value;
