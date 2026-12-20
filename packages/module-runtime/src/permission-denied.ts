/** A refusal the owner can read about: a catalog code and the values its words take */
export interface Refusal {
  code: string;
  params: Record<string, string>;
}

/** The module asked for something it is not allowed; the text is what the module's author reads */
export class PermissionDenied extends Error {
  override readonly name = "PermissionDenied";

  constructor(
    message: string,
    readonly refusal?: Refusal,
  ) {
    super(message);
  }
}
