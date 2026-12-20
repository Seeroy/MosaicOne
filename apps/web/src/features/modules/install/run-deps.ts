import type { ModulePackage, TrustModuleResult } from "@mosaic/api-client";
import type { Problem } from "@/shared/api/problem";
import type { Outcome } from "./model.ts";

export interface Step {
  key: string;
  moduleId: string;
  /** steps that have to succeed first */
  needs: string[];
  body: { archiveBase64: string; confirmUnsigned: boolean; confirmPermissions: boolean };
  /** null: the package keeps the level the install gave it */
  promote: { confirmUnsigned: boolean } | null;
  /** give every extra access the installed package asks for */
  grant: boolean;
}

export interface RunDeps {
  install: (body: Step["body"]) => Promise<ModulePackage>;
  trust: (slug: string, body: { confirmUnsigned: boolean }) => Promise<TrustModuleResult>;
  grant: (slug: string, grant: ModulePackage["grants"][number]["id"]) => Promise<unknown>;
  /** waits for the code of the second factor; false when the owner gives up */
  unlock: (problem: Problem) => Promise<boolean>;
  stopped: () => boolean;
  report: (key: string, outcome: Outcome) => void;
}
