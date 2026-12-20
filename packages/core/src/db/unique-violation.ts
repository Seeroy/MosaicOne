import { Prisma } from "@mosaic/db";

/** A unique index rejected the write; the caller turns it into its own conflict code */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
