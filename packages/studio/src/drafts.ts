import { randomUUID } from "node:crypto";
import { mkdir, readdir, realpath, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { packModule } from "@mosaic/module-pack";
import { type ModulePackageContents, readPackage } from "@mosaic/module-runtime";
import { z } from "zod";
import { isDraftFile, MAX_FILES, moduleIdOf, NAME, slugOf } from "./draft-files.ts";

/** A mistake in the draft that its author can fix; the message is written for them */
export class DraftError extends Error {
  override readonly name = "DraftError";
}

export interface FileChange {
  path: string;
  /** null removes the file */
  content: string | null;
}

const History = z.array(z.object({ path: z.string(), content: z.string().nullable() }));

export interface BuiltDraft {
  archive: Uint8Array;
  contents: ModulePackageContents;
}

export interface DraftsOptions {
  dataDir: string;
  /** where the hub is installed: the template and the libraries of a build come from it */
  hubRoot: string;
}

const read = async (path: string): Promise<Uint8Array | undefined> => {
  const file = Bun.file(path);
  return (await file.exists()) ? file.bytes() : undefined;
};

async function walk(folder: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(join(folder, prefix), { withFileTypes: true }).catch(() => []);
  const found = await Promise.all(
    entries
      .filter((entry) => entry.name !== "node_modules")
      .map((entry) => {
        const path = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
        return entry.isDirectory() ? walk(folder, path) : Promise.resolve([path]);
      }),
  );
  return found.flat().toSorted();
}

/** nothing here runs, a build becomes a module only when the owner installs it (ADR-0046) */
export class ModuleDrafts {
  constructor(private readonly options: DraftsOptions) {}

  private home(userId: string, name?: string): string {
    const owner = join(this.options.dataDir, "studio", userId);
    if (name === undefined) return owner;
    if (!NAME.test(name)) throw new DraftError(`A draft name is ${NAME.source}`);
    return join(owner, name);
  }

  // under node_modules Bun refuses to run macros, which would otherwise execute during the build
  private sources(userId: string, name: string): string {
    return join(this.home(userId, name), "node_modules", "draft");
  }

  async names(userId: string): Promise<string[]> {
    const entries = await readdir(this.home(userId), { withFileTypes: true }).catch(() => []);
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .toSorted();
  }

  files(userId: string, name: string): Promise<string[]> {
    return walk(this.sources(userId, name));
  }

  /** The sources of every draft as `<name>/<path>`; builds and undo history can be made again */
  async exportSources(userId: string): Promise<Array<[string, string]>> {
    const found: Array<[string, string]> = [];
    for (const name of await this.names(userId)) {
      // a folder the studio could not have made is skipped rather than failing the whole export
      if (!NAME.test(name)) continue;
      for (const path of await this.files(userId, name)) {
        const content = await this.read(userId, name, path);
        if (content !== undefined) found.push([`${name}/${path}`, content]);
      }
    }
    return found;
  }

  async read(userId: string, name: string, path: string): Promise<string | undefined> {
    if (!isDraftFile(path)) return undefined;
    const file = Bun.file(join(this.sources(userId, name), path));
    return (await file.exists()) ? file.text() : undefined;
  }

  templateFiles(): Promise<string[]> {
    return walk(join(this.options.hubRoot, "templates/module")).then((files) =>
      files.filter(isDraftFile),
    );
  }

  async templateFile(path: string): Promise<string | undefined> {
    if (!isDraftFile(path)) return undefined;
    const file = Bun.file(join(this.options.hubRoot, "templates/module", path));
    return (await file.exists()) ? file.text() : undefined;
  }

  /** Writes the files and returns the id under which `restore` puts the previous ones back */
  async write(userId: string, name: string, changes: readonly FileChange[]): Promise<string> {
    const wrong = changes.find((change) => !isDraftFile(change.path));
    if (wrong) throw new DraftError(`A module cannot hold the file ${wrong.path}`);
    const paths = new Set(await this.files(userId, name));
    for (const { path, content } of changes) {
      if (content === null) paths.delete(path);
      else paths.add(path);
    }
    if (paths.size > MAX_FILES) throw new DraftError(`A module holds at most ${MAX_FILES} files`);
    const previous: FileChange[] = [];
    for (const { path } of changes) {
      previous.push({ path, content: (await this.read(userId, name, path)) ?? null });
    }
    const revision = randomUUID();
    await Bun.write(this.history(userId, name, revision), JSON.stringify(previous));
    await this.apply(userId, name, changes);
    return revision;
  }

  async restore(userId: string, name: string, revision: string): Promise<boolean> {
    const saved = await read(this.history(userId, name, z.uuid().parse(revision)));
    if (!saved) return false;
    await this.apply(userId, name, History.parse(JSON.parse(new TextDecoder().decode(saved))));
    return true;
  }

  private history(userId: string, name: string, revision: string): string {
    return join(this.home(userId, name), "history", `${revision}.json`);
  }

  private async apply(userId: string, name: string, changes: readonly FileChange[]): Promise<void> {
    const folder = this.sources(userId, name);
    for (const { path, content } of changes) {
      const target = join(folder, path);
      if (content === null) await rm(target, { force: true });
      else await Bun.write(target, content);
    }
  }

  /** Packs the sources in the confined mode and keeps the archive for the owner to install */
  async build(userId: string, name: string): Promise<BuiltDraft & { warnings: string[] }> {
    const folder = this.sources(userId, name);
    await mkdir(folder, { recursive: true });
    const { hubRoot } = this.options;
    let archive: Uint8Array;
    let warnings: string[];
    try {
      ({ archive, warnings } = await packModule(await realpath(folder), {
        confinement: { hubRoot },
      }));
    } catch (error: unknown) {
      throw new DraftError(error instanceof Error ? error.message : String(error), {
        cause: error,
      });
    }
    const contents = readPackage(archive);
    await this.check(userId, name, contents);
    const target = this.packagePath(userId, name);
    await mkdir(dirname(target), { recursive: true });
    await Bun.write(`${target}.next`, archive);
    await rename(`${target}.next`, target);
    return { archive, contents, warnings };
  }

  private async check(
    userId: string,
    name: string,
    contents: ModulePackageContents,
  ): Promise<void> {
    const { manifest, migrations } = contents;
    if (manifest.id !== moduleIdOf(name) || manifest.slug !== slugOf(name)) {
      throw new DraftError(`The manifest needs id ${moduleIdOf(name)} and slug ${slugOf(name)}`);
    }
    const installed = await this.installed(userId, name);
    if (!installed) return;
    if (Bun.semver.order(manifest.version, installed.contents.manifest.version) <= 0) {
      throw new DraftError(`Raise the version above ${installed.contents.manifest.version}`);
    }
    const changed = installed.contents.migrations.find(
      (old) => !migrations.some((item) => item.name === old.name && item.sha256 === old.sha256),
    );
    if (changed) {
      throw new DraftError(`${changed.name} is already applied: leave it and add a new migration`);
    }
  }

  private packagePath(userId: string, name: string): string {
    return join(this.home(userId, name), "package.mosaicmod");
  }

  private installedPath(userId: string, name: string): string {
    return join(this.home(userId, name), "installed.mosaicmod");
  }

  private async load(path: string): Promise<BuiltDraft | undefined> {
    const archive = await read(path);
    return archive && { archive, contents: readPackage(archive) };
  }

  built(userId: string, name: string): Promise<BuiltDraft | undefined> {
    return this.load(this.packagePath(userId, name));
  }

  installed(userId: string, name: string): Promise<BuiltDraft | undefined> {
    return this.load(this.installedPath(userId, name));
  }

  async markInstalled(userId: string, name: string, archive: Uint8Array): Promise<void> {
    await Bun.write(this.installedPath(userId, name), archive);
  }

  /** Throws the build away; with `restore` undone writes it is not offered again until built anew */
  async dropBuild(userId: string, name: string): Promise<void> {
    await rm(this.packagePath(userId, name), { force: true });
  }

  /** Everything the owner's drafts hold; returns how many there were */
  async discardAll(userId: string): Promise<number> {
    const names = await this.names(userId);
    await rm(this.home(userId), { recursive: true, force: true });
    return names.length;
  }

  /** Sources, history and builds; an installed module keeps running */
  async discard(userId: string, name: string): Promise<void> {
    await rm(this.home(userId, name), { recursive: true, force: true });
  }
}
