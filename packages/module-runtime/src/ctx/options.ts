import type {
  ModuleArtifact,
  ModuleArtifactInput,
  ModuleCtx,
  OccurrencesRequest,
  ProcessName,
  ProviderDefinition,
  ScheduleRequest,
  ScheduleState,
  Logger,
} from "@mosaic/sdk";
import type { CoreLink } from "../capabilities.ts";
import type { ModuleGrants } from "../grants.ts";
import type { ProviderHooks } from "../remote-provider.ts";

/** the scheduler package behind it keeps the rows */
export interface SchedulerSink {
  /** `firstFire` places the first fire at an instant instead of the wall-clock `at` */
  schedule(source: string, request: ScheduleRequest & { firstFire?: Date }): Promise<Date>;
  cancel(source: string, userId: string, key: string): Promise<boolean>;
  status(
    source: string,
    userId: string,
    keys: readonly string[],
  ): Promise<Record<string, ScheduleState>>;
  occurrences(request: OccurrencesRequest): string[];
}

/** What the core does for `ctx.artifacts`; `slug` is the module, the only owner of what it may touch */
export interface ArtifactsSink {
  create(slug: string, input: ModuleArtifactInput): Promise<ModuleArtifact>;
  update(
    slug: string,
    userId: string,
    id: string,
    change: Parameters<ModuleCtx["artifacts"]["update"]>[2],
  ): Promise<ModuleArtifact>;
  get(
    slug: string,
    userId: string,
    id: string,
  ): Promise<(ModuleArtifact & { text: string | null }) | null>;
  list(
    slug: string,
    userId: string,
    filters?: Parameters<ModuleCtx["artifacts"]["list"]>[1],
  ): Promise<ModuleArtifact[]>;
}

/** Where the providers a module registers go; the AI layer's registry satisfies it */
export interface ProviderSink {
  register(definition: ProviderDefinition, owner: string, hooks?: ProviderHooks): () => void;
}

export interface CtxOptions {
  /** the module asked for `permissions.aiProvider` */
  aiProvider?: boolean | undefined;
  providers?: ProviderSink | undefined;
  /** what the manifest allows; without it the module has no permissions at all */
  grants?: ModuleGrants | undefined;
  /** where calls to the core go, absent in tests */
  link?: CoreLink | undefined;
  /** `locales/` of the package, for the `t` a view is drawn with */
  localesDir?: string | undefined;
  /** the module asked for `permissions.artifacts` */
  artifacts?: boolean | undefined;
  artifactLibrary?: ArtifactsSink | undefined;
  id: string;
  slug: string;
  version: string;
  process: ProcessName;
  /** connection string of the module's own role */
  databaseUrl: string;
  logger?: Logger;
}
