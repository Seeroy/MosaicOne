import type { ModulePackage, ModulePackageReview } from "@mosaic/api-client";
import type { Problem } from "@/shared/api/problem";

export interface Batch {
  /** a new pick or drop is a new batch, even of the same files */
  id: number;
  sources: PackageSource[];
}

/** where a package comes from; `name` is shown until the package itself says its name */
export type PackageSource =
  | { kind: "file"; name: string; file: File }
  | { kind: "catalog"; name: string; slug: string };

export type Entry = { key: string; fileName: string } & (
  | { kind: "reading" }
  | { kind: "rejected"; problem: Problem }
  | { kind: "ready"; archiveBase64: string; review: ModulePackageReview }
);

export type ReadyEntry = Extract<Entry, { kind: "ready" }>;

/** what the owner decided about one package; every yes starts as no */
export interface Choice {
  included: boolean;
  confirmUnsigned: boolean;
  confirmPermissions: boolean;
  /** promote to trusted right after the install, the same request as from the card of the module */
  trusted: boolean;
  confirmTrustUnsigned: boolean;
  /** give the extra accesses the package asks for right after the install, set only by "agree to all" */
  grantAll: boolean;
}

export const NO_CHOICE = {
  included: false,
  confirmUnsigned: false,
  confirmPermissions: false,
  trusted: false,
  confirmTrustUnsigned: false,
  grantAll: false,
} as const satisfies Choice;

export type Promotion =
  | { kind: "none" }
  | { kind: "promoting" }
  | { kind: "trusted" }
  | { kind: "telegram" }
  | { kind: "failed"; problem: Problem };

export type Granting = { kind: "none" } | { kind: "given" } | { kind: "failed"; problem: Problem };

export type Outcome =
  | { kind: "waiting" }
  | { kind: "installing" }
  | { kind: "installed"; module: ModulePackage; promotion: Promotion; grants: Granting }
  | { kind: "failed"; problem: Problem }
  | { kind: "skipped"; because: string }
  | { kind: "stopped" };

export type Phase = "reviewing" | "choosing" | "running" | "finished";
