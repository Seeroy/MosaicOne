import type { User } from "@mosaic/db";

/** what wording a reply to the owner needs */
export type OwnerSettings = Pick<User, "id" | "language" | "timezone" | "role">;
