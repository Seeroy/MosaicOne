import { toLocale } from "@mosaic/i18n";
import type { SearchHit } from "@mosaic/sdk";

/** The parts of the core the hub search looks through besides the modules */
export const CORE_SEARCH_SOURCES = [
  "chats",
  "projects",
  "artifacts",
  "calendar",
  "memory",
  "jobs",
] as const;
export type CoreSearchSource = (typeof CORE_SEARCH_SOURCES)[number];

export interface HubSearchRequest {
  userId: string;
  query: string;
  /** hits per provider */
  limit: number;
  locale: string;
  timeZone: string;
  /** the message that asked: it holds the words by definition and is not a find */
  triggerMessageId?: string | undefined;
  /** sections kept from whoever asks: a provider also leaves out what is a copy of their content */
  hidden?: ReadonlySet<string> | undefined;
}

export interface CoreSearchProvider {
  source: CoreSearchSource;
  title: { ru: string; en: string };
  search(request: HubSearchRequest): Promise<SearchHit[]>;
}

/** What the hub search needs from the modules: one question to every provider they registered */
export interface ModuleSearch {
  search(request: {
    userId: string;
    query: string;
    limit: number;
  }): Promise<Array<{ provider: string; slug: string; title: string; hits: SearchHit[] }>>;
}

export type HubSearchGroup = { provider: string; title: string; hits: SearchHit[] } & (
  | { source: "module"; slug: string }
  | { source: CoreSearchSource }
);

export interface HubSearch {
  /** `sees` narrows the core sources for a caller that may not read all of them; they are not even asked */
  search(
    request: HubSearchRequest,
    sees?: (source: CoreSearchSource) => boolean,
  ): Promise<HubSearchGroup[]>;
}

/** The modules and the core asked side by side; only groups that found something come back, modules first */
export function createHubSearch(
  modules: ModuleSearch,
  core: readonly CoreSearchProvider[],
): HubSearch {
  return {
    async search(request, sees = () => true) {
      const { userId, query, limit } = request;
      const [found, own] = await Promise.all([
        modules.search({ userId, query, limit }),
        Promise.all(
          core
            .filter((provider) => sees(provider.source))
            .map(async (provider): Promise<HubSearchGroup> => ({
              source: provider.source,
              provider: `core.${provider.source}`,
              title: provider.title[toLocale(request.locale)],
              hits: await provider.search(request),
            })),
        ),
      ]);
      return [
        ...found.map((group): HubSearchGroup => ({ ...group, source: "module" })),
        ...own.filter((group) => group.hits.length > 0),
      ];
    },
  };
}
