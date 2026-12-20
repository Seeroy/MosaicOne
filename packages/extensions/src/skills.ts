/** The Agent Skills of the owner: rows in the database, files under the data folder of the modules (ADR-0030) */
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import {
  AppError,
  CommonErrors,
  type Database,
  RequestContext,
  type SecretBox,
  toJson,
} from "@mosaic/core";
import type { AgentSkill } from "@mosaic/db";
import { z } from "zod";
import {
  bundleFromMarkdown,
  bundleFromZip,
  safePath,
  SKILL_FILE,
  type SkillBundle,
} from "./bundle.ts";
import { ExtensionErrors } from "./errors.ts";
import { mergedValues, openValues, sealValues, type Values } from "./fields.ts";
import { type SkillSecret, SkillSecretSchema, skillBody } from "./frontmatter.ts";
import { checkPin, filesDigest } from "./pin.ts";
import { type SkillSource, SkillSourceSchema, type SkillSources } from "./skill-sources.ts";

const MAX_SKILLS = 100;

const FileSchema = z.object({ path: z.string(), size: z.number() });

export type SkillRow = AgentSkill;

export interface SkillView {
  id: string;
  name: string;
  description: string;
  license: string | null;
  source: SkillSource;
  enabled: boolean;
  fields: Array<{ name: string; description: string; filled: boolean }>;
  files: Array<{ path: string; size: number }>;
  installedAt: Date;
  updatedAt: Date;
}

/** What a skill is installed from: a source to download, or the file the owner uploaded */
export type SkillInput =
  | Exclude<SkillSource, { kind: "upload" }>
  | { kind: "upload"; filename: string; content: Uint8Array };

export const secretsOfSkill = (row: Pick<SkillRow, "fields">): SkillSecret[] =>
  z.array(SkillSecretSchema).parse(row.fields);

export const filesOfSkill = (row: Pick<SkillRow, "files">): Array<{ path: string; size: number }> =>
  z.array(FileSchema).parse(row.files);

export const sourceOfSkill = (row: Pick<SkillRow, "source">): SkillSource =>
  SkillSourceSchema.parse(row.source);

export class AgentSkills {
  constructor(
    private readonly deps: {
      prisma: Database;
      secrets: SecretBox;
      sources: SkillSources;
      dataDir: string;
    },
  ) {}

  private ownerFolder(userId: string): string {
    return join(this.deps.dataDir, "extensions", "skills", userId);
  }

  folder(row: Pick<SkillRow, "userId" | "name">): string {
    return join(this.ownerFolder(row.userId), row.name);
  }

  values(row: SkillRow): Values {
    return openValues(this.deps.secrets, row.values);
  }

  view(row: SkillRow): SkillView {
    const values = this.values(row);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      license: row.license,
      source: sourceOfSkill(row),
      enabled: row.enabled,
      fields: secretsOfSkill(row).map((secret) => ({
        ...secret,
        filled: values[secret.name] !== undefined,
      })),
      files: filesOfSkill(row),
      installedAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async rows(): Promise<SkillRow[]> {
    return this.deps.prisma.agentSkill.findMany({ orderBy: { name: "asc" } });
  }

  async list(): Promise<SkillView[]> {
    return (await this.rows()).map((row) => this.view(row));
  }

  async row(id: string): Promise<SkillRow> {
    const row = await this.deps.prisma.agentSkill.findFirst({ where: { id } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return row;
  }

  byName(name: string): Promise<SkillRow | null> {
    return this.deps.prisma.agentSkill.findFirst({ where: { name } });
  }

  async load(input: SkillInput): Promise<SkillBundle> {
    if (input.kind !== "upload") return this.deps.sources.load(input);
    const name = input.filename.toLowerCase();
    if (name.endsWith(".zip")) return bundleFromZip(input.content);
    if (name.endsWith(".md")) return bundleFromMarkdown(input.content);
    throw new AppError(ExtensionErrors.SKILL_INVALID, {
      detail: "A skill is uploaded as a .md or a .zip file",
    });
  }

  private async writeFiles(userId: string, bundle: SkillBundle): Promise<void> {
    const target = join(this.ownerFolder(userId), bundle.header.name);
    const fresh = `${target}.new-${crypto.randomUUID()}`;
    try {
      for (const [path, content] of bundle.files) {
        const file = resolve(fresh, safePath(path));
        if (!file.startsWith(`${resolve(fresh)}${sep}`)) {
          throw new AppError(ExtensionErrors.SKILL_INVALID, { detail: "A path leaves the skill" });
        }
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, content);
      }
      await rm(target, { recursive: true, force: true });
      await rename(fresh, target);
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  }

  /** Installs a skill; one of the same name is replaced and keeps its switch and what the owner filled in */
  async install(input: SkillInput, pin?: string): Promise<SkillView> {
    const bundle = await this.load(input);
    checkPin(pin, filesDigest(bundle.files));
    return this.store(input, bundle);
  }

  private async store(input: SkillInput, bundle: SkillBundle): Promise<SkillView> {
    const userId = RequestContext.userId();
    const { header } = bundle;
    const existing = await this.byName(header.name);
    if (!existing && (await this.deps.prisma.agentSkill.count()) >= MAX_SKILLS) {
      throw new AppError(ExtensionErrors.EXTENSION_LIMIT, {
        detail: `No more than ${MAX_SKILLS} skills`,
      });
    }
    await this.writeFiles(userId, bundle);
    const source: SkillSource =
      input.kind === "upload" ? { kind: "upload", filename: input.filename } : input;
    const kept = existing ? mergedValues(this.values(existing), {}, header.secrets) : {};
    const data = {
      description: header.description,
      license: header.license,
      source: toJson(source),
      fields: toJson(header.secrets),
      values: sealValues(this.deps.secrets, kept),
      files: toJson(
        [...bundle.files].map(([path, content]) => ({ path, size: content.byteLength })),
      ),
    };
    const row = existing
      ? await this.deps.prisma.agentSkill.update({ where: { id: existing.id }, data })
      : await this.deps.prisma.agentSkill.create({
          data: { ...data, userId, name: header.name },
        });
    return this.view(row);
  }

  /** Downloads the skill again from where it came from */
  async update(id: string): Promise<SkillView> {
    const row = await this.row(id);
    const source = sourceOfSkill(row);
    if (source.kind === "upload") throw new AppError(ExtensionErrors.SKILL_NOT_UPDATABLE);
    const bundle = await this.load(source);
    if (bundle.header.name !== row.name) {
      throw new AppError(ExtensionErrors.SKILL_INVALID, {
        detail: `The source now holds a skill called ${bundle.header.name}`,
      });
    }
    return this.store(source, bundle);
  }

  async change(
    id: string,
    change: { enabled?: boolean | undefined; values?: Record<string, string | null> | undefined },
  ): Promise<SkillView> {
    const row = await this.row(id);
    const updated = await this.deps.prisma.agentSkill.update({
      where: { id },
      data: {
        ...(change.enabled !== undefined && { enabled: change.enabled }),
        ...(change.values && {
          values: sealValues(
            this.deps.secrets,
            mergedValues(this.values(row), change.values, secretsOfSkill(row)),
          ),
        }),
      },
    });
    return this.view(updated);
  }

  async remove(id: string): Promise<SkillView> {
    const row = await this.row(id);
    await this.deps.prisma.agentSkill.delete({ where: { id } });
    await rm(this.folder(row), { recursive: true, force: true });
    return this.view(row);
  }

  /** A file of an installed skill; only the ones listed at install are read */
  async file(row: SkillRow, path: string): Promise<Uint8Array | null> {
    if (!filesOfSkill(row).some((file) => file.path === path)) return null;
    return readFile(join(this.folder(row), path));
  }

  async body(row: SkillRow): Promise<string> {
    const main = await this.file(row, SKILL_FILE);
    return main ? skillBody(new TextDecoder().decode(main)) : "";
  }
}
