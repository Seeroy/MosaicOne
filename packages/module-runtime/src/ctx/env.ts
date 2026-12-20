import type { CoreMethod } from "../capabilities.ts";
import type { ModuleGrants } from "../grants.ts";
import type { CtxOptions } from "./options.ts";
import type { Registrations } from "./registrations.ts";

/** What the parts of `ctx` are built from */
export interface CtxEnv {
  options: CtxOptions;
  grants: ModuleGrants;
  call: (method: CoreMethod, params: unknown) => Promise<unknown>;
  registered: Registrations;
}
