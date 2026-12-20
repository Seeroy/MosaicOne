import { describe, expect, test } from "bun:test";
import { SkillSources } from "./skill-sources.ts";

const SKILL = "---\nname: acme-patterns\ndescription: Patterns of Acme\n---\n\n# Body\n";

const tree = (path: string): string =>
  JSON.stringify({ tree: [{ path, mode: "100644", type: "blob", size: SKILL.length }] });

const sources = (answers: Record<string, string>): SkillSources =>
  new SkillSources(
    async (input) => {
      const body = answers[String(input instanceof Request ? input.url : input)];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    },
    { api: "https://api.acme.test", raw: "https://raw.acme.test" },
  );

const VERCEL = {
  "https://api.acme.test/repos/vercel-labs/agent-skills/git/trees/main?recursive=1": tree(
    "skills/patterns/SKILL.md",
  ),
  "https://raw.acme.test/vercel-labs/agent-skills/main/skills/patterns/SKILL.md": SKILL,
};

describe("the catalogs of skills", () => {
  test("a silent catalog is named and the others are still listed", async () => {
    const found = await sources(VERCEL).catalog("acme");
    expect(found.skills).toEqual([
      {
        catalog: "vercel",
        repository: "vercel-labs/agent-skills",
        name: "patterns",
        description: "Patterns of Acme",
      },
    ]);
    expect(found.unavailable).toEqual(["anthropics", "huggingface"]);
  });

  test("a skill is taken from the folder of its catalog, whatever name its header gives", async () => {
    const bundle = await sources(VERCEL).load({
      kind: "catalog",
      catalog: "vercel",
      name: "patterns",
    });
    expect(bundle.header.name).toBe("acme-patterns");
  });

  test("when none answers, that is the failure", async () => {
    await expect(sources({}).catalog("")).rejects.toMatchObject({
      code: "SKILL_SOURCE_UNAVAILABLE",
    });
  });
});
