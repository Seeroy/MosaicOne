import type { z } from "zod";
import { checkManifest } from "./manifest-checks.ts";
import { ManifestObject } from "./manifest-object.ts";

export const ManifestSchema = ManifestObject.superRefine(checkManifest);

export type Manifest = z.output<typeof ManifestSchema>;
export type ManifestInput = z.input<typeof ManifestSchema>;
