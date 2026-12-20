import type { Database } from "../db/user-scope.ts";

/** what ending shares and telling of it needs, so the installer of packages can do both */
export type SharingStore = Pick<Database, "shareGrant" | "user" | "notification" | "auditLog">;
