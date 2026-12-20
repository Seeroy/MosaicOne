import { createHash } from "node:crypto";
import type { Database } from "@mosaic/core";
import { type CatalogIndex, CatalogIndexSchema } from "@mosaic/module-pack/catalog";
import { AnswerStore, type KeptAnswer } from "./answer-store.ts";
import { fetchBytes, fetchJson, type RemoteFetch, RemoteFailure } from "./remote.ts";

const MAX_INDEX_BYTES = 4 * 1024 * 1024;
const MAX_PACKAGE_BYTES = 25 * 1024 * 1024;
// a package is far larger than an index, and the browser waits for it longer
const PACKAGE_TIMEOUT_MS = 40_000;
const FRESH_MS = 6 * 60 * 60 * 1000;

export type CatalogAnswer = KeptAnswer<CatalogIndex>;

/** The catalog of packages: its index as last read, and the files it names (ADR-0085) */
export class ModuleCatalog {
  private readonly store: AnswerStore<CatalogIndex> | null;

  /** `url`: the address of `index.json`, null when the catalog is switched off */
  constructor(
    prisma: Database,
    readonly url: string | null,
    private readonly fetch: RemoteFetch,
    warn: (message: string) => void = () => {},
  ) {
    this.store =
      url === null
        ? null
        : new AnswerStore(
            prisma,
            "module-catalog",
            CatalogIndexSchema,
            url,
            () => fetchJson(fetch, url, MAX_INDEX_BYTES),
            warn,
          );
  }

  async read(): Promise<CatalogAnswer> {
    return this.store?.read(FRESH_MS) ?? { value: null, checkedAt: null, failed: false };
  }

  async refresh(): Promise<CatalogAnswer> {
    return this.store?.refresh() ?? { value: null, checkedAt: null, failed: false };
  }

  /** The package of a module, null when the catalog has none; the bytes are the ones the index names */
  async download(slug: string): Promise<Uint8Array | null> {
    const found = await this.fetchPackage(await this.read(), slug);
    // a release between the reading of the index and now replaces both, so the index is read once more
    const sure = found === "changed" ? await this.fetchPackage(await this.refresh(), slug) : found;
    if (sure === "changed") throw new RemoteFailure(`The package of ${slug} is not the listed one`);
    return sure;
  }

  private async fetchPackage(
    { value }: CatalogAnswer,
    slug: string,
  ): Promise<Uint8Array | "changed" | null> {
    const item = value?.modules.find((module) => module.slug === slug);
    if (!item || this.url === null) return null;
    const address = new URL(item.file, this.url).href;
    const archive = await fetchBytes(this.fetch, address, MAX_PACKAGE_BYTES, {
      timeoutMs: PACKAGE_TIMEOUT_MS,
    });
    if (archive === null) return "changed";
    if (createHash("sha256").update(archive).digest("hex") !== item.sha256) return "changed";
    return archive;
  }
}
