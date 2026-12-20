/** Where a skill is downloaded from: a known catalog, a GitHub folder, the address of a SKILL.md */
import { AppError } from "@mosaic/core";
import { z } from "zod";
import {
  bundleFromMarkdown,
  bundleFromZip,
  checkSize,
  MAX_SKILL_BYTES,
  safePath,
  SKILL_FILE,
  type SkillBundle,
  skillBundle,
} from "./bundle.ts";
import { type CatalogId, CatalogIdSchema, repositoryOf, SKILL_CATALOGS } from "./catalogs.ts";
import { ExtensionErrors } from "./errors.ts";
import { download, downloadJson, type Fetch, FetchFailure } from "./fetching.ts";
import { parseSkillHeader, SKILL_NAME } from "./frontmatter.ts";

export const SkillSourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("catalog"),
    catalog: CatalogIdSchema,
    /** the folder of the skill in that catalog */
    name: z.string().max(64).regex(SKILL_NAME),
  }),
  z.object({ kind: z.literal("url"), url: z.url({ protocol: /^https?$/ }).max(500) }),
  z.object({ kind: z.literal("upload"), filename: z.string().min(1).max(200) }),
]);
export type SkillSource = z.output<typeof SkillSourceSchema>;
export type RemoteSkillSource = Exclude<SkillSource, { kind: "upload" }>;

export interface GitHubEndpoints {
  api: string;
  raw: string;
}

const GITHUB: GitHubEndpoints = {
  api: "https://api.github.com",
  raw: "https://raw.githubusercontent.com",
};

const CATALOG_TTL_MS = 60 * 60 * 1000;
const MAX_TREE_BYTES = 8 * 1024 * 1024;
const MAX_HEADER_BYTES = 256 * 1024;
const PARALLEL = 6;

const Tree = z.looseObject({
  truncated: z.boolean().optional(),
  tree: z.array(
    z.looseObject({
      path: z.string(),
      mode: z.string(),
      type: z.string(),
      size: z.number().optional(),
    }),
  ),
});
type TreeEntry = z.output<typeof Tree>["tree"][number];

interface Folder {
  owner: string;
  repo: string;
  ref: string;
  /** empty for the root of the repository, otherwise without slashes at the ends */
  folder: string;
}

export interface CatalogSkill {
  catalog: CatalogId;
  repository: string;
  name: string;
  description: string;
}

export interface CatalogAnswer {
  skills: CatalogSkill[];
  /** catalogs that did not answer this time */
  unavailable: CatalogId[];
}

/** also `.../tree/<ref>/<folder>` and `.../blob/...`; refs with a slash are not supported */
export function githubFolder(raw: string): Folder | null {
  const url = new URL(raw);
  if (url.hostname !== "github.com") return null;
  const [owner, repo, kind, ref, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!owner || !repo) return null;
  const name = repo.replace(/\.git$/, "");
  if (kind === undefined) return { owner, repo: name, ref: "HEAD", folder: "" };
  if ((kind !== "tree" && kind !== "blob") || !ref) return null;
  if (kind === "blob" && rest.at(-1) !== SKILL_FILE) return null;
  const folder = kind === "blob" ? rest.slice(0, -1) : rest;
  return { owner, repo: name, ref, folder: folder.map(decodeURIComponent).join("/") };
}

const unavailable = (error: unknown): AppError =>
  error instanceof AppError
    ? error
    : new AppError(ExtensionErrors.SKILL_SOURCE_UNAVAILABLE, {
        detail: error instanceof Error ? error.message.slice(0, 300) : "The download failed",
      });

async function inBatches<Item, Result>(
  items: readonly Item[],
  work: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  for (let from = 0; from < items.length; from += PARALLEL) {
    results.push(...(await Promise.all(items.slice(from, from + PARALLEL).map(work))));
  }
  return results;
}

export class SkillSources {
  private readonly cache = new Map<CatalogId, { at: number; skills: Promise<CatalogSkill[]> }>();

  constructor(
    private readonly fetch: Fetch,
    private readonly github: GitHubEndpoints = GITHUB,
  ) {}

  private async tree({ owner, repo, ref }: Folder): Promise<TreeEntry[]> {
    const path = [owner, repo, "git", "trees", ref].map(encodeURIComponent).join("/");
    const parsed = Tree.parse(
      await downloadJson(
        this.fetch,
        `${this.github.api}/repos/${path}?recursive=1`,
        MAX_TREE_BYTES,
        { Accept: "application/vnd.github+json" },
      ),
    );
    if (parsed.truncated) throw new FetchFailure("The repository is too large to be listed");
    return parsed.tree;
  }

  private file({ owner, repo, ref }: Folder, path: string, limit: number): Promise<Uint8Array> {
    const encoded = [owner, repo, ref, ...path.split("/")].map(encodeURIComponent).join("/");
    return download(this.fetch, `${this.github.raw}/${encoded}`, limit);
  }

  private async folder(folder: Folder): Promise<SkillBundle> {
    const prefix = folder.folder === "" ? "" : `${folder.folder}/`;
    const inside = (await this.tree(folder)).filter(
      (entry) => entry.type !== "tree" && entry.path.startsWith(prefix),
    );
    if (!inside.some((entry) => entry.path === `${prefix}${SKILL_FILE}`)) {
      throw new AppError(ExtensionErrors.SKILL_INVALID, {
        detail: `There is no ${SKILL_FILE} in this folder`,
      });
    }
    // 120000 is a link and 160000 another repository: neither is a file of the skill
    if (inside.some((entry) => entry.mode === "120000" || entry.mode === "160000")) {
      throw new AppError(ExtensionErrors.SKILL_INVALID, {
        detail: "Links and submodules are not allowed in a skill",
      });
    }
    checkSize(
      inside.length,
      inside.reduce((sum, entry) => sum + (entry.size ?? 0), 0),
    );
    const files = await inBatches(inside, async (entry) => {
      const path = safePath(entry.path.slice(prefix.length));
      return [path, await this.file(folder, entry.path, MAX_SKILL_BYTES)] as const;
    });
    return skillBundle(new Map(files));
  }

  async load(source: RemoteSkillSource): Promise<SkillBundle> {
    try {
      if (source.kind === "catalog") {
        const catalog = SKILL_CATALOGS[source.catalog];
        return await this.folder({ ...catalog, folder: `${catalog.folder}/${source.name}` });
      }
      const folder = githubFolder(source.url);
      if (folder) return await this.folder(folder);
      const bytes = await download(this.fetch, source.url, MAX_SKILL_BYTES);
      return new URL(source.url).pathname.endsWith(".zip")
        ? bundleFromZip(bytes)
        : bundleFromMarkdown(bytes);
    } catch (error: unknown) {
      throw unavailable(error);
    }
  }

  private async readCatalog(id: CatalogId): Promise<CatalogSkill[]> {
    const catalog = SKILL_CATALOGS[id];
    const names = (await this.tree(catalog)).flatMap((entry) => {
      const match = new RegExp(`^${catalog.folder}/([^/]+)/${SKILL_FILE}$`).exec(entry.path);
      return match?.[1] ? [match[1]] : [];
    });
    // the files come from the raw host, which the hourly limit of the GitHub API does not count
    const skills = await inBatches(names, async (name) => {
      try {
        const path = `${catalog.folder}/${name}/${SKILL_FILE}`;
        const bytes = await this.file(catalog, path, MAX_HEADER_BYTES);
        const header = parseSkillHeader(new TextDecoder().decode(bytes));
        return { catalog: id, repository: repositoryOf(id), name, description: header.description };
      } catch {
        return null;
      }
    });
    return skills.flatMap((skill) => skill ?? []);
  }

  private listed(id: CatalogId): Promise<CatalogSkill[]> {
    const found = this.cache.get(id);
    if (found && Date.now() - found.at <= CATALOG_TTL_MS) return found.skills;
    const skills = this.readCatalog(id).catch((error: unknown) => {
      this.cache.delete(id);
      throw error;
    });
    this.cache.set(id, { at: Date.now(), skills });
    return skills;
  }

  /** The skills of the catalogs that mention every word of the query, each catalog read at most once an hour */
  async catalog(query: string): Promise<CatalogAnswer> {
    const ids = CatalogIdSchema.options;
    const read = await Promise.allSettled(ids.map((id) => this.listed(id)));
    const failed = read.find((result) => result.status === "rejected");
    // one silent catalog must not hide the others
    if (failed && read.every((result) => result.status === "rejected")) {
      throw unavailable(failed.reason);
    }
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return {
      skills: read
        .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
        .filter((skill) => {
          const text = `${skill.name} ${skill.description}`.toLowerCase();
          return words.every((word) => text.includes(word));
        }),
      unavailable: ids.filter((_, index) => read[index]?.status === "rejected"),
    };
  }
}
