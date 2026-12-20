import type { AskLink } from "./contract.ts";

export type Find = Omit<AskLink, "ref">;

/** Only a screen of this app: a module cannot send the owner elsewhere */
export const isScreenPath = (path: string): boolean => /^\/(?![/\\])\S*$/.test(path);

/** the model cites by number, so a link in the answer can only be to something it was shown */
export class FindBook {
  private readonly finds: AskLink[] = [];
  private readonly texts: string[] = [];

  /** undefined for a thing without a screen of its own */
  add(find: Find): number | undefined {
    if (!isScreenPath(find.path)) return undefined;
    const known = this.finds.find((item) => item.path === find.path);
    if (known) return known.ref;
    const ref = this.finds.length + 1;
    this.finds.push({ ...find, ref });
    return ref;
  }

  get(ref: number): AskLink | undefined {
    return this.finds[ref - 1];
  }

  /** What a tool returned, kept to tell an address of the owner's data from an invented one */
  saw(output: unknown): void {
    this.texts.push(JSON.stringify(output) ?? "");
  }

  wasShown(text: string): boolean {
    return this.texts.some((seen) => seen.includes(text));
  }
}
