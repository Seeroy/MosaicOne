/** every JSON body is small unless its route is listed here, parsing happens before the sign-in check */
export const DEFAULT_BODY_LIMIT = "1mb";

/** artifacts, attachments, skill and module archives travel as base64 in JSON */
export const UPLOAD_BODY_LIMIT = "36mb";

/** module routes take chunks of imports, 3 MB of bytes is 4 MB of base64 */
export const MODULE_BODY_LIMIT = "6mb";

/** the routes that take uploads, matched on the path after the global prefix */
export const UPLOAD_PATHS: readonly RegExp[] = [
  /^\/api\/data\/settings\/import\/?$/,
  /^\/api\/artifacts(\/|$)/,
  /^\/api\/attachments\/?$/,
  /^\/api\/voice\/transcribe\/?$/,
  /^\/api\/extensions\/skills(\/|$)/,
  /^\/api\/modules\/packages(\/|$)/,
];

export const MODULE_PATHS: readonly RegExp[] = [/^\/api\/m\//];
