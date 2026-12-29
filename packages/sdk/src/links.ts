import type { OwnerContext } from "./common.ts";
import type { Localized } from "./entity.ts";

/** A record as the owner sees it in the block of related things */
export interface LinkableRecord {
  /** the module's own id of the thing */
  id: string;
  title: string;
  /** one line more, such as the day, the list or the start of the text */
  subtitle?: string | undefined;
  /** done, archived or past: shown dimmed */
  muted?: boolean | undefined;
  /** what the record says, read by the assistant in a chat of a project it is linked to */
  text?: string | undefined;
  /** artifact ids of files the record holds itself, listed to the assistant beside its links */
  files?: readonly string[] | undefined;
}

export interface LinkableResolveRequest extends OwnerContext {
  /** whatever was stored or named by the model, not necessarily ids of this module */
  ids: readonly string[];
}

export interface LinkableSearchRequest extends OwnerContext {
  /** empty: the records the owner most likely means, the newest first */
  query: string;
  limit: number;
}

/** A kind of record the owner may link to records of any module */
export interface LinkableKind {
  /** the entity as `frontend.contributes.entityLinks` names it, its screen is where a link leads */
  entity: string;
  /** one record of the kind, such as "Task" */
  title: Localized;
  /** a name from the icon set of the UI schema */
  icon: string;
  /** the owner's records among these ids; what is deleted or never was is left out */
  resolve(request: LinkableResolveRequest): Promise<readonly LinkableRecord[]>;
  search(request: LinkableSearchRequest): Promise<readonly LinkableRecord[]>;
}
