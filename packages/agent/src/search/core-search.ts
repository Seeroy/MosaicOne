import type { ArtifactService } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import { artifactSearch } from "./artifact-search.ts";
import { chatSearch } from "./chat-search.ts";
import type { CoreSearchProvider } from "./hub-search.ts";
import { jobSearch } from "./job-search.ts";
import { memorySearch } from "./memory-search.ts";
import { projectSearch } from "./project-search.ts";

/** The sources of the core that live below the calendar; the calendar brings its own */
export const coreSearchProviders = (
  prisma: Database,
  artifacts: Pick<ArtifactService, "list">,
): CoreSearchProvider[] => [
  chatSearch(prisma),
  projectSearch(prisma),
  artifactSearch(artifacts),
  memorySearch(prisma),
  jobSearch(prisma),
];
