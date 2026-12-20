"use client";

import { storedChoice } from "../hooks/stored-choice.ts";

/** Rows of the picker as they lie on the screen */
export const TOAST_PLACES = [
  "top-left",
  "top",
  "top-right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const;
export type ToastPlace = (typeof TOAST_PLACES)[number];

const DEFAULT_PLACE: ToastPlace = "bottom";
const place = storedChoice("mosaic.toast.place");

const isToastPlace = (value: unknown): value is ToastPlace =>
  TOAST_PLACES.some((item) => item === value);

export const isTopPlace = (value: ToastPlace): boolean => value.startsWith("top");

export const setToastPlace = (next: ToastPlace): void => place.write(next);

/** Where notices appear on this device */
export function useToastPlace(): ToastPlace {
  const stored = place.use();
  return isToastPlace(stored) ? stored : DEFAULT_PLACE;
}
