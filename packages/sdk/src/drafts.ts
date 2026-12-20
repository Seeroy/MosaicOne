import type { JsonObject } from "./common.ts";

/** `saving` means the owner's yes is being carried out */
export interface ModuleDraftInfo {
  id: string;
  entity: string;
  status: "pending" | "saving" | "saved" | "declined";
  /** the id `commit` returned, once saved */
  resultId: string | null;
  /** ISO 8601 UTC */
  createdAt: string;
  expiresAt: string;
}

export interface ModuleDraftRequest {
  userId: string;
  /** the name of an entity the module registered */
  entity: string;
  payload: JsonObject;
}
