import { z } from "zod";

export const Id = z.uuid();
export const Title = z.string().trim().min(1).max(200);
export const At = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "wall-clock time like 2026-12-04T10:00");
