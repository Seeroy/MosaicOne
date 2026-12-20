import { AppError, CommonErrors } from "@mosaic/core";

export interface Owner {
  userId: string;
  /** the zone of the owner, the default for an event that names none */
  timeZone: string;
  language: string;
}

export const notFound = (): AppError => new AppError(CommonErrors.NOT_FOUND);

export const ownerOf = (context: { userId: string; timeZone: string; locale: string }): Owner => ({
  userId: context.userId,
  timeZone: context.timeZone,
  language: context.locale,
});
