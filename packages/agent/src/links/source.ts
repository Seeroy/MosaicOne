import type {
  LinkableRecord,
  LinkableResolveRequest,
  LinkableSearchRequest,
  Localized,
} from "@mosaic/sdk";

/** A kind of record an active module offers for linking */
export interface LinkKind {
  /** `<module id>/<entity>`, the text a stored reference carries */
  type: string;
  slug: string;
  moduleName: Localized;
  tile: { color: string; icon: string };
  title: Localized;
  icon: string;
}

/** Where the records live; the module runtime is one */
export interface LinkableSource {
  linkKinds(): LinkKind[];
  /** null when the module is off or failed to answer, so nothing can be said about its records */
  resolveRecords(
    type: string,
    request: LinkableResolveRequest,
  ): Promise<readonly LinkableRecord[] | null>;
  searchRecords(
    type: string,
    request: LinkableSearchRequest,
  ): Promise<readonly LinkableRecord[] | null>;
  /** the screen of the record; null when nothing shows it */
  linkOf(ref: unknown): string | null;
}
