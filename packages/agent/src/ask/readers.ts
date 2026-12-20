import { z } from "zod";
import { createArtifactTools } from "../artifact-tools.ts";
import { createMemoryTools } from "../memory-tools.ts";
import type { ArtifactStore, MemoryStore } from "../ports.ts";
import type { AskReader } from "./tools.ts";

const MemoryFileSchema = z.object({ path: z.string() });
const ArtifactReadSchema = z.object({
  artifact: z.object({ id: z.string(), title: z.string() }),
});

/** The memory files and the artifacts of the library read in full; the calendar brings its own reader */
export function coreAskReaders(memory: MemoryStore, artifacts: ArtifactStore): AskReader[] {
  const readMemory = createMemoryTools({ store: memory, runId: "ask" })
    .filter((tool) => tool.name === "memory_read")
    .map((tool): AskReader => ({
      section: "memory",
      tool,
      finds: (output) => {
        const file = MemoryFileSchema.safeParse(output);
        if (!file.success) return [];
        const { path } = file.data;
        return [
          { title: path, path: `/memory?file=${encodeURIComponent(path)}`, source: "memory" },
        ];
      },
    }));
  const readArtifact = createArtifactTools({ store: artifacts })
    .filter((tool) => tool.name === "artifact_read")
    .map((tool): AskReader => ({
      section: "artifacts",
      tool,
      finds: (output) => {
        const read = ArtifactReadSchema.safeParse(output);
        if (!read.success) return [];
        const { id, title } = read.data.artifact;
        return [{ title, path: `/artifacts?open=${id}`, source: "artifacts" }];
      },
    }));
  return [...readMemory, ...readArtifact];
}
