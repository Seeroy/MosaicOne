/** the thing a Share button is on: where it lives, what kind it is and its id there */
export interface ShareTarget {
  space: string;
  kind: string;
  id: string;
  title: string;
  /** the kind lets the other side change it, so the owner may offer that level */
  writable?: boolean | undefined;
}
