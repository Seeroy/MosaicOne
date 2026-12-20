import { runAsUser } from "@mosaic/core";

export const asOwner = <T>(userId: string, work: () => Promise<T>): Promise<T> =>
  runAsUser(userId, { type: "system" }, work);
