import type { PointedRef } from "./ref.ts";

/** what Cmd+K lists and the agent's `search` tool returns */
export interface SearchHit {
  /** the module's own id of the thing */
  id: string;
  title: string;
  snippet?: string | undefined;
  /** the screen that opens it, e.g. `/m/notes/<id>` */
  path?: string | undefined;
  ref?: PointedRef | undefined;
}

export interface SearchQuery {
  userId: string;
  query: string;
  limit: number;
}

/** What a module can be asked when the owner searches: its own data only */
export interface SearchProvider {
  /** unique inside the module; hits are shown under `<slug>.<id>` */
  id: string;
  title: string;
  search(query: SearchQuery): Promise<readonly SearchHit[]>;
}

export interface KnowledgeQuery {
  userId: string;
  /** the tag of a project, lowercase and without a leading `#` */
  tag: string;
  /** when not empty, only records whose title or text holds any of these words, ignoring case */
  words: readonly string[];
  limit: number;
}

/** A record of a module that belongs to the knowledge base of a project */
export interface KnowledgeRecord {
  /** the module's own id of the thing */
  id: string;
  title: string;
  text: string;
  /** the screen that opens it, e.g. `/m/notes/<id>` */
  path?: string | undefined;
}

export interface KnowledgeAnswer {
  /** the most recently changed first, at most `limit` */
  records: readonly KnowledgeRecord[];
  /** how many match in all */
  total: number;
}

/** The records of a module the owner filed under a tag: what a chat of a project with that tag may read */
export interface KnowledgeProvider {
  /** unique inside the module */
  id: string;
  records(query: KnowledgeQuery): Promise<KnowledgeAnswer>;
}
