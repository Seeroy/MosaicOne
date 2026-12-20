import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/** Where the bytes of artifact versions live; Postgres keeps only the rows (ADR-0016) */
export interface ArtifactStorage {
  put(key: string, bytes: Uint8Array, mime: string): Promise<void>;
  /** null when there is no such object */
  get(key: string): Promise<Uint8Array | null>;
  /** deleting an absent object is not an error */
  delete(key: string): Promise<void>;
}

const isMissing = (error: unknown): boolean =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

/** Objects in a Map: for tests that need no disk */
export class MemoryArtifactStorage implements ArtifactStorage {
  readonly objects = new Map<string, Uint8Array>();
  async put(key: string, bytes: Uint8Array, _mime: string): Promise<void> {
    this.objects.set(key, bytes.slice());
  }
  async get(key: string): Promise<Uint8Array | null> {
    return this.objects.get(key)?.slice() ?? null;
  }
  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }
}

/** Objects as files under a directory: the store of end-to-end tests */
export class FileArtifactStorage implements ArtifactStorage {
  private readonly root: string;
  constructor(root: string) {
    this.root = resolve(root);
  }

  // a key is built by the service, but the check keeps a bad one from leaving the directory
  private pathOf(key: string): string {
    const path = resolve(join(this.root, key));
    if (!path.startsWith(this.root + sep)) throw new Error(`Bad storage key ${key}`);
    return path;
  }

  async put(key: string, bytes: Uint8Array, _mime: string): Promise<void> {
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }
  async get(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.pathOf(key)));
    } catch (error: unknown) {
      if (isMissing(error)) return null;
      throw error;
    }
  }
  async delete(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }
}
