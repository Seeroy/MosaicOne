import { describe, expect, test } from "bun:test";
import { AppError } from "@mosaic/core";
import { zipSync } from "fflate";
import { bundleFromMarkdown, bundleFromZip, MAX_SKILL_BYTES, MAX_SKILL_FILES } from "./bundle.ts";
import { parseSkillHeader, skillBody } from "./frontmatter.ts";
import { parseRegistryPage } from "./registry.ts";
import { commandLine, registryPlan } from "./server-plan.ts";
import { githubFolder, SkillSources } from "./skill-sources.ts";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const skill = (header: string): string => `---\n${header}\n---\n\n# Body\n`;
const MINIMAL = skill("name: greeting\ndescription: Greets people");

const codeOf = (work: () => unknown): string => {
  try {
    work();
  } catch (error: unknown) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  return "nothing was thrown";
};

describe("the header of a skill", () => {
  test("is read with its optional fields, unknown ones tolerated", () => {
    const text = skill(
      "name: pdf-tools\ndescription: Works with PDF\nlicense: MIT\nallowed-tools: Read\nextra: 1",
    );
    expect(parseSkillHeader(text)).toMatchObject({
      name: "pdf-tools",
      description: "Works with PDF",
      license: "MIT",
      secrets: [],
    });
    expect(skillBody(text)).toBe("# Body");
  });

  test.each([
    ["no frontmatter", "# Just a text"],
    ["no name", skill("description: x")],
    ["capitals", skill("name: PDF\ndescription: x")],
    ["a leading hyphen", skill("name: -pdf\ndescription: x")],
    ["a trailing hyphen", skill("name: pdf-\ndescription: x")],
    ["a double hyphen", skill("name: p--df\ndescription: x")],
    ["a long name", skill(`name: ${"a".repeat(65)}\ndescription: x`)],
    ["no description", skill("name: pdf")],
    ["a long description", skill(`name: pdf\ndescription: ${"a".repeat(1025)}`)],
    ["broken YAML", skill("name: [pdf")],
  ])("is refused with %s", (_, text) => {
    expect(codeOf(() => parseSkillHeader(text))).toBe("SKILL_INVALID");
  });

  test("the variables of OpenClaw and Hermes become keys, those of the hub do not", () => {
    const openclaw = skill(
      'name: a\ndescription: x\nmetadata: \'{"openclaw":{"requires":{"env":["ACME_TOKEN","PATH","bad name"]}}}\'',
    );
    expect(parseSkillHeader(openclaw).secrets).toEqual([{ name: "ACME_TOKEN", description: "" }]);
    const hermes = skill(
      "name: a\ndescription: x\nrequired_environment_variables:\n  - name: ACME_KEY\n    prompt: The key\n  - HOME",
    );
    expect(parseSkillHeader(hermes).secrets).toEqual([
      { name: "ACME_KEY", description: "The key" },
    ]);
  });
});

const zip = (files: Record<string, string>): Uint8Array =>
  zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, bytes(text)])));

describe("an uploaded skill", () => {
  test("may sit at the top of the archive or in its only folder", () => {
    for (const root of ["", "greeting/"]) {
      const bundle = bundleFromZip(
        zip({
          [`${root}SKILL.md`]: MINIMAL,
          [`${root}scripts/a.sh`]: "echo",
          "__MACOSX/x": "noise",
        }),
      );
      expect([...bundle.files.keys()].toSorted()).toEqual(["SKILL.md", "scripts/a.sh"]);
    }
    expect(bundleFromMarkdown(bytes(MINIMAL)).header.name).toBe("greeting");
  });

  test.each(["../escape", "a/../../escape", "/etc/passwd", "C:/windows", "a\\b", "a//b"])(
    "is refused with the path %s",
    (path) => {
      expect(codeOf(() => bundleFromZip(zip({ "SKILL.md": MINIMAL, [path]: "x" })))).toBe(
        "SKILL_INVALID",
      );
    },
  );

  test("is refused with a link inside", () => {
    const archive = zipSync({
      "SKILL.md": bytes(MINIMAL),
      link: [bytes("/etc/passwd"), { os: 3, attrs: 0o120777 << 16 }],
    });
    expect(codeOf(() => bundleFromZip(archive))).toBe("SKILL_INVALID");
  });

  test("is refused when it unpacks to too much or holds too many files", () => {
    const heavy = zipSync({ "SKILL.md": bytes(MINIMAL), big: new Uint8Array(MAX_SKILL_BYTES + 1) });
    expect(codeOf(() => bundleFromZip(heavy))).toBe("SKILL_TOO_LARGE");
    const many = zip(
      Object.fromEntries([
        ["SKILL.md", MINIMAL],
        ...Array.from({ length: MAX_SKILL_FILES }, (_, index) => [`f${index}`, "x"]),
      ]),
    );
    expect(codeOf(() => bundleFromZip(many))).toBe("SKILL_TOO_LARGE");
  });

  test("is refused without a SKILL.md or when it is not an archive", () => {
    expect(codeOf(() => bundleFromZip(zip({ "readme.md": "x" })))).toBe("SKILL_INVALID");
    expect(codeOf(() => bundleFromZip(bytes("not a zip at all, just text")))).toBe("SKILL_INVALID");
  });
});

const sources = (answers: Record<string, string>): SkillSources =>
  new SkillSources(
    async (input) => {
      const body = answers[String(input instanceof Request ? input.url : input)];
      return body === undefined ? new Response("no", { status: 404 }) : new Response(body);
    },
    { api: "https://api.acme.test", raw: "https://raw.acme.test" },
  );

const tree = (mode: string): string =>
  JSON.stringify({
    tree: [
      { path: "pdf/SKILL.md", mode: "100644", type: "blob", size: 60 },
      { path: "pdf/run.sh", mode, type: "blob", size: 4 },
    ],
  });

const answers = (mode: string): Record<string, string> => ({
  "https://api.acme.test/repos/acme/skills/git/trees/main?recursive=1": tree(mode),
  "https://raw.acme.test/acme/skills/main/pdf/SKILL.md": MINIMAL,
  "https://raw.acme.test/acme/skills/main/pdf/run.sh": "echo",
});

describe("a skill from the network", () => {
  test("a GitHub address names a folder", () => {
    expect(githubFolder("https://github.com/acme/skills/tree/main/skills/pdf")).toEqual({
      owner: "acme",
      repo: "skills",
      ref: "main",
      folder: "skills/pdf",
    });
    expect(githubFolder("https://github.com/acme/skills/blob/v1/pdf/SKILL.md")?.folder).toBe("pdf");
    expect(githubFolder("https://github.com/acme/skills")?.ref).toBe("HEAD");
    expect(githubFolder("https://github.com/acme/skills/issues/1")).toBeNull();
    expect(githubFolder("https://acme.test/SKILL.md")).toBeNull();
  });

  const source = { kind: "url", url: "https://github.com/acme/skills/tree/main/pdf" } as const;

  test("a folder is downloaded file by file", async () => {
    const bundle = await sources(answers("100755")).load(source);
    expect([...bundle.files.keys()].toSorted()).toEqual(["SKILL.md", "run.sh"]);
  });

  test("a link in the repository is refused, a failed download has its own code", async () => {
    await expect(sources(answers("120000")).load(source)).rejects.toMatchObject({
      code: "SKILL_INVALID",
    });
    await expect(sources({}).load(source)).rejects.toMatchObject({
      code: "SKILL_SOURCE_UNAVAILABLE",
    });
  });
});

const meta = (status: string, isLatest: boolean) => ({
  "io.modelcontextprotocol.registry/official": { status, isLatest },
});

describe("the registry", () => {
  const server = {
    name: "test.acme/mcp",
    version: "1.2.0",
    unknownField: true,
    remotes: [
      { type: "sse", url: "https://mcp.acme.test/sse" },
      {
        type: "streamable-http",
        url: "https://mcp.acme.test/mcp",
        headers: [{ name: "Authorization", isRequired: true, isSecret: true }],
      },
    ],
    packages: [
      { registryType: "pypi", identifier: "acme-mcp", version: "1.2.0" },
      {
        registryType: "npm",
        identifier: "@acme/mcp",
        version: "1.2.0",
        transport: { type: "stdio" },
        environmentVariables: [{ name: "ACME_TOKEN", isSecret: true }],
      },
    ],
  };
  const page = parseRegistryPage({
    servers: [
      { server, _meta: meta("active", true) },
      { server: { ...server, name: "test.acme/old" }, _meta: meta("active", false) },
      { server: { ...server, name: "test.acme/gone" }, _meta: meta("deleted", true) },
      { nonsense: true },
    ],
    metadata: { nextCursor: "next", count: 4 },
  });

  test("shows only active latest entries and survives what it cannot read", () => {
    expect(page.servers.map((item) => item.name)).toEqual(["test.acme/mcp"]);
    expect(page.nextCursor).toBe("next");
    expect(page.servers[0]).toMatchObject({
      remote: { url: "https://mcp.acme.test/mcp" },
      local: { identifier: "@acme/mcp", version: "1.2.0" },
      other: [],
    });
  });

  test("a local server runs an npm package of a fixed version with Bun", () => {
    const entry = page.servers[0];
    if (!entry) throw new Error("no entry");
    const plan = registryPlan(entry, "local");
    expect([plan.command, ...plan.args]).toEqual(["bun", "x", "--bun", "@acme/mcp@1.2.0"]);
    expect(registryPlan(entry).transport).toBe("http");
    expect(codeOf(() => registryPlan({ ...entry, local: null }, "local"))).toBe("MCP_NOT_RUNNABLE");
  });

  const only = (entry: Record<string, unknown>) =>
    parseRegistryPage({
      servers: [{ server: { name: "x", version: "1.0.0", ...entry }, _meta: meta("active", true) }],
    }).servers[0];

  test("a PyPI package of an exact version is started with uv", () => {
    const entry = only({
      packages: [
        { registryType: "oci", identifier: "ghcr.io/acme/mcp" },
        {
          registryType: "pypi",
          identifier: "acme-mcp",
          version: "1.2.0.post1",
          packageArguments: [{ type: "positional", value: "serve" }],
        },
      ],
    });
    if (!entry) throw new Error("no entry");
    expect(entry.other).toEqual(["oci"]);
    const plan = registryPlan(entry);
    expect([plan.command, ...plan.args]).toEqual(["uvx", "acme-mcp@1.2.0.post1", "serve"]);
  });

  test.each([
    ["a range", { identifier: "acme-mcp", version: ">=1.0" }],
    ["a moving tag", { identifier: "acme-mcp", version: "latest" }],
    ["an option for a name", { identifier: "--from", version: "1.0.0" }],
    ["a path for a name", { identifier: "../acme", version: "1.0.0" }],
    ["an address for a name", { identifier: "acme@https://acme.test/x.whl", version: "1.0.0" }],
  ])("a PyPI package with %s is not run", (_, found) => {
    expect(only({ packages: [{ registryType: "pypi", ...found }] })?.local).toBeNull();
  });

  test("the older SSE transport is taken only without Streamable HTTP", () => {
    const entry = only({ remotes: [{ type: "sse", url: "https://mcp.acme.test/sse" }] });
    if (!entry) throw new Error("no entry");
    expect(registryPlan(entry)).toMatchObject({ transport: "sse" });
  });

  test("a package whose name looks like an option is not run", () => {
    const hostile = parseRegistryPage({
      servers: [
        {
          server: {
            name: "x",
            version: "1",
            packages: [{ registryType: "npm", identifier: "--eval", version: "1" }],
          },
          _meta: meta("active", true),
        },
      ],
    });
    expect(hostile.servers[0]?.local).toBeNull();
  });

  test("a command is shown with the borders of its arguments", () => {
    expect(commandLine(["bun", "x", "a b", "it's"])).toBe("bun x 'a b' 'it'\\''s'");
  });
});
