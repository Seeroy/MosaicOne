import type { Database } from "@mosaic/core";
import { CORE_VERSION } from "@mosaic/module-runtime";
import { z } from "zod";
import { AnswerStore } from "./answer-store.ts";
import { fetchJson, type RemoteFetch } from "./remote.ts";

export const HUB_REPOSITORY = "https://github.com/Seeroy/MosaicOne";
const RELEASES_URL = "https://api.github.com/repos/Seeroy/MosaicOne/releases?per_page=20";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_NOTES = 20_000;
const FRESH_MS = 6 * 60 * 60 * 1000;
// any account may ask again, and GitHub answers 60 times an hour
const AGAIN_MS = 60_000;

const GithubReleasesSchema = z.array(
  z.object({
    tag_name: z.string(),
    name: z.string().nullable(),
    body: z.string().nullable(),
    html_url: z.url({ protocol: /^https$/ }),
    published_at: z.iso.datetime().nullable(),
    prerelease: z.boolean(),
    draft: z.boolean(),
  }),
);

export const HubReleaseSchema = z.object({
  version: z.string(),
  name: z.string().nullable(),
  /** Markdown */
  notes: z.string(),
  url: z.string(),
  publishedAt: z.iso.datetime().nullable(),
  prerelease: z.boolean(),
});
const HubReleasesSchema = z.array(HubReleaseSchema);

export type HubRelease = z.output<typeof HubReleaseSchema>;

export interface HubUpdates {
  /** newest first, as published */
  releases: HubRelease[];
  /** a published version newer than this one, null when there is none */
  newer: HubRelease | null;
  checkedAt: Date | null;
  failed: boolean;
}

const numbered = (tag: string): string => tag.replace(/^v/, "");

export function newerRelease(
  releases: readonly HubRelease[],
  current: string = CORE_VERSION,
): HubRelease | null {
  let newest: HubRelease | null = null;
  for (const release of releases) {
    if (release.prerelease || !/^\d+\.\d+\.\d+$/.test(release.version)) continue;
    if (Bun.semver.order(release.version, newest?.version ?? current) > 0) newest = release;
  }
  return newest;
}

async function askGithub(fetch: RemoteFetch): Promise<HubRelease[]> {
  const answer = await fetchJson(fetch, RELEASES_URL, MAX_BYTES, {
    headers: { accept: "application/vnd.github+json" },
  });
  // no such repository yet is the same as no releases
  return GithubReleasesSchema.parse(answer ?? [])
    .filter((release) => !release.draft)
    .map((release) => ({
      version: numbered(release.tag_name),
      name: release.name || null,
      notes: (release.body ?? "").slice(0, MAX_NOTES),
      url: release.html_url,
      publishedAt: release.published_at,
      prerelease: release.prerelease,
    }));
}

/** The published versions of the hub */
export class HubReleases {
  private readonly store: AnswerStore<HubRelease[]>;

  constructor(
    prisma: Database,
    /** false: nothing is asked, the hub knows only its own version */
    readonly enabled: boolean,
    fetch: RemoteFetch,
    warn: (message: string) => void = () => {},
  ) {
    this.store = new AnswerStore(
      prisma,
      "hub-releases",
      HubReleasesSchema,
      RELEASES_URL,
      () => askGithub(fetch),
      warn,
    );
  }

  async read(how: "kept" | "again" = "kept"): Promise<HubUpdates> {
    if (!this.enabled) return { releases: [], newer: null, checkedAt: null, failed: false };
    const answer = await this.store.read(how === "again" ? AGAIN_MS : FRESH_MS);
    const releases = answer.value ?? [];
    return {
      releases,
      newer: newerRelease(releases),
      checkedAt: answer.checkedAt,
      failed: answer.failed,
    };
  }
}
