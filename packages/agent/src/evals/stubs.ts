import type { ToolHost, ToolSpec } from "../ports.ts";
import type { ProjectDocument, ProjectSource } from "../project-context.ts";
import { projectMemoryPath } from "../project-memory.ts";
import { fakeToolHost, type MemoryArtifacts } from "../testing/memory.ts";
import type { ToolGroup } from "../tool-groups.ts";
import type { EvalCase } from "./format.ts";

/** What a stub shows the model: its own words, or those of the core tool it stands for */
export function specOfStub(
  tool: EvalCase["tools"][number],
  coreSpecs: readonly ToolSpec[],
): ToolSpec {
  if (!tool.core) {
    return {
      name: tool.name,
      description: tool.description ?? tool.name,
      label: { ru: tool.name, en: tool.name },
      kind: tool.kind,
      reversible: tool.reversible,
      inputSchema: tool.input,
    };
  }
  const real = coreSpecs.find((spec) => spec.name === tool.name);
  if (!real) throw new Error(`${tool.name} is not a tool of the core`);
  return real;
}

export function stubHost(
  tools: EvalCase["tools"],
  coreSpecs: readonly ToolSpec[],
  skills: ReadonlyArray<{ slug: string; text: string }>,
  groups: readonly ToolGroup[] = [],
): ToolHost {
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const host = fakeToolHost(
    [...byName.values()].map((tool) => ({
      ...specOfStub(tool, coreSpecs),
      run: () => tool.output ?? { ok: true },
      preview: (input) => ({
        kind: "summary" as const,
        text: `${tool.name} ${JSON.stringify(input)}`,
      }),
    })),
  );
  return { ...host, skills: () => skills, groups: () => groups };
}

/** The project of a case: its files are artifacts of the case, and all of them belong to it */
export async function evalProject(
  project: NonNullable<EvalCase["project"]>,
  artifacts: MemoryArtifacts,
): Promise<ProjectSource> {
  const documents: ProjectDocument[] = [];
  for (const file of project.files) {
    const input = { kind: "document" as const, title: file.title, content: file.text };
    const { id } = await artifacts.create(input);
    documents.push({ id, title: file.title, text: file.text });
  }
  return {
    forPrompt: async () => ({
      title: project.title,
      instruction: project.instruction,
      memory: { path: projectMemoryPath(project.title, new Set()), content: null },
      files: {
        listed: documents.map(({ id, title }) => ({ id, title, kind: "document" })),
        total: documents.length,
      },
      ...(project.tag !== undefined && { records: { tag: project.tag, listed: [], total: 0 } }),
    }),
    documents: async () => documents,
  };
}
