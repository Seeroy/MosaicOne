export type InstallFailure =
  /** the archive or its manifest is malformed */
  | "invalid"
  /** the core version or a dependency does not match */
  | "incompatible"
  /** no signature, and the owner did not confirm installing it anyway */
  | "unsigned"
  /** the signature does not match the content */
  | "bad_signature"
  /** an update signed by another key than the installed build, or unsigned after a signed one */
  | "publisher_changed"
  /** an update asks for more than the installed version, and the owner did not confirm that */
  | "permissions_widened"
  /** staging or a migration failed */
  | "failed"
  /** no such package */
  | "not_found"
  /** other packages depend on this one */
  | "has_dependents"
  /** a built-in package, or one already at that trust tier */
  | "trust_fixed"
  /** the package does not ask for this right, or runs inside the hub and needs no grant */
  | "not_grantable";

/** A refusal the caller can turn into an answer; `message` is safe to show, `cause` keeps the raw error */
export class InstallError extends Error {
  /** ids of the packages the refusal is about, e.g. the dependents that block a removal */
  readonly subjects: string[];

  constructor(
    readonly failure: InstallFailure,
    message: string,
    options?: { cause?: unknown; subjects?: string[] },
  ) {
    super(message, options);
    this.subjects = options?.subjects ?? [];
    this.name = "InstallError";
  }
}
