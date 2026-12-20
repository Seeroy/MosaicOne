import { z } from "zod";
import type en from "../messages/en.json";

export const LOCALES = ["ru", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ru";

export type Messages = typeof en;

/** Every error code carries what happened, why and what to do (AGENTS.md rule 17) */
export const ErrorMessageSchema = z.object({
  title: z.string().min(1),
  explanation: z.string().min(1),
  action: z.string().min(1),
});

export type ErrorMessage = z.output<typeof ErrorMessageSchema>;

export const isLocale = (value: string | undefined): value is Locale =>
  LOCALES.some((locale) => locale === value);

export const toLocale = (value: string | undefined): Locale =>
  isLocale(value) ? value : DEFAULT_LOCALE;

export { format } from "./format.ts";

export {
  type DescribedPermission,
  type PermissionTexts,
  type PermissionWording,
  permissionWording,
} from "./permissions.ts";
