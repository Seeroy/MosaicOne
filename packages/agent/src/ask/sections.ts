import { z } from "zod";
import { CORE_SEARCH_SOURCES } from "../search/hub-search.ts";

const SECTION = new RegExp(`^(${CORE_SEARCH_SOURCES.join("|")}|module:[a-z0-9][a-z0-9._-]{0,80})$`);

/** A part of the hub the owner can keep from the model of a question: a source of the core or one module */
export const AskSectionIdSchema = z.string().regex(SECTION);

const MODULE_PREFIX = "module:";

export const moduleSectionId = (slug: string): string => `${MODULE_PREFIX}${slug}`;

export const hiddenModules = (hidden: ReadonlySet<string>): string[] =>
  [...hidden].flatMap((id) =>
    id.startsWith(MODULE_PREFIX) ? [id.slice(MODULE_PREFIX.length)] : [],
  );

/** files made by a hidden module or brought by a hidden conversation */
export const hiddenOrigins = (
  hidden: ReadonlySet<string>,
): { modules: string[]; chats: boolean; jobs: boolean } => ({
  modules: hiddenModules(hidden),
  chats: hidden.has("chats"),
  jobs: hidden.has("jobs"),
});
