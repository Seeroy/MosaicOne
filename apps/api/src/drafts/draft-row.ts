import type { ModuleDraft } from "@mosaic/db";
import { z } from "zod";

export type DraftRow = ModuleDraft;
export type Payload = Record<string, z.core.util.JSONType>;

export const PayloadSchema = z.record(z.string(), z.json());
