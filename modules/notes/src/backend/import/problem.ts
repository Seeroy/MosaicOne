import type { ImportErrorCode } from "../../import-codes.ts";

/** A file the owner gave that cannot be imported; the code is worded in the module's `locales` */
export class ImportProblem extends Error {
  constructor(readonly code: ImportErrorCode) {
    super(code);
  }
}
