import { z } from "zod";

/** the name a module gives a refusal; the hub shows it as `mod.<slug>.<CODE>`, so no module speaks for another */
export const MODULE_ERROR_CODE = /^[A-Z][A-Z0-9_]{1,63}$/;

/** what a refusal of a module may answer with: the request or the moment is wrong, never the hub itself */
export const MODULE_ERROR_STATUSES = [400, 403, 404, 409, 410, 422, 429, 502, 503] as const;

const MAX_MODULE_ERRORS = 64;
const MAX_PARAMS = 8;
const MAX_PARAM_LENGTH = 200;
const PARAM_NAME = /^[a-z][A-Za-z0-9]{0,31}$/;

const ModuleErrorDeclarationSchema = z
  .object({ status: z.literal(MODULE_ERROR_STATUSES) })
  .strict();

/** the `errors` of the manifest: each code with its HTTP status; the words live in `locales/<lang>.json` */
export const ModuleErrorsSchema = z
  .record(z.string().regex(MODULE_ERROR_CODE, "UPPER_SNAKE_CASE"), ModuleErrorDeclarationSchema)
  .refine((codes) => Object.keys(codes).length <= MAX_MODULE_ERRORS, {
    message: `at most ${MAX_MODULE_ERRORS} error codes`,
  });

export type ModuleErrorDeclarations = z.output<typeof ModuleErrorsSchema>;

/** values the words of the code take, `{name}` in the text; shown as plain text, never as markup */
export type ModuleErrorParams = Readonly<Record<string, string | number | boolean>>;

/**
 * A refusal the owner can read about: a code of the manifest's `errors`, translated in `locales`.
 * The message is for the assistant and the log, the screens show the translation
 */
export class ModuleError extends Error {
  override readonly name = "ModuleError";

  constructor(
    readonly code: string,
    readonly params: ModuleErrorParams = {},
    message: string = code,
  ) {
    super(message);
  }
}

/** a typed way to throw the codes of the manifest, so a typo fails the build and not the owner */
export function defineErrors<const Code extends string>(
  codes: readonly Code[],
): (code: Code, params?: ModuleErrorParams, message?: string) => ModuleError {
  for (const code of codes) {
    if (!MODULE_ERROR_CODE.test(code))
      throw new Error(`Error code ${code} must be UPPER_SNAKE_CASE`);
  }
  return (code, params, message) => new ModuleError(code, params, message);
}

const ModuleErrorTextSchema = z.object({
  title: z.string().trim().min(1).max(120),
  /** what happened and why */
  explanation: z.string().trim().min(1).max(400),
  /** what to do */
  action: z.string().trim().min(1).max(200),
});

export type ModuleErrorText = z.output<typeof ModuleErrorTextSchema>;

export const ModuleErrorTextsSchema = z.object({
  ru: ModuleErrorTextSchema,
  en: ModuleErrorTextSchema,
});

export type ModuleErrorTexts = z.output<typeof ModuleErrorTextsSchema>;

const LocaleErrors = z.object({ errors: z.record(z.string(), z.unknown()).optional() });

/**
 * The words of every declared code from `locales/ru.json` and `locales/en.json`;
 * `missing` names what pack and the installer refuse a package for
 */
export function moduleErrorTexts(
  declared: ModuleErrorDeclarations,
  locales: { ru: unknown; en: unknown },
): { texts: Map<string, ModuleErrorTexts>; missing: string[] } {
  const words = {
    ru: LocaleErrors.safeParse(locales.ru).data?.errors ?? {},
    en: LocaleErrors.safeParse(locales.en).data?.errors ?? {},
  };
  const texts = new Map<string, ModuleErrorTexts>();
  const missing: string[] = [];
  for (const code of Object.keys(declared)) {
    const pair = ModuleErrorTextsSchema.safeParse({ ru: words.ru[code], en: words.en[code] });
    if (pair.success) {
      texts.set(code, pair.data);
      continue;
    }
    for (const locale of ["ru", "en"] as const) {
      if (!ModuleErrorTextSchema.safeParse(words[locale][code]).success)
        missing.push(`locales/${locale}.json errors.${code} needs title, explanation and action`);
    }
  }
  return { texts, missing };
}

const Thrown = z.object({
  name: z.literal("ModuleError"),
  code: z.string(),
  params: z.unknown().optional(),
  message: z.string().optional(),
});

/** a thrown `ModuleError`, recognized by shape: every bundle carries its own copy of the class */
export function thrownModuleError(
  error: unknown,
): { code: string; params: ModuleErrorParams; message: string } | null {
  const parsed = Thrown.safeParse(error);
  if (!parsed.success) return null;
  return {
    code: parsed.data.code,
    params: cleanErrorParams(parsed.data.params),
    message: parsed.data.message ?? parsed.data.code,
  };
}

const visible = (text: string): string =>
  text
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PARAM_LENGTH);

/** only short primitives under plain names pass; anything else of a module is dropped, not trusted */
export function cleanErrorParams(params: unknown): ModuleErrorParams {
  if (typeof params !== "object" || params === null || Array.isArray(params)) return {};
  const kept: Record<string, string | number | boolean> = {};
  for (const [name, value] of Object.entries(params)) {
    if (Object.keys(kept).length >= MAX_PARAMS) break;
    if (!PARAM_NAME.test(name)) continue;
    if (typeof value === "string") kept[name] = visible(value);
    else if (typeof value === "boolean") kept[name] = value;
    else if (typeof value === "number" && Number.isFinite(value)) kept[name] = value;
  }
  return kept;
}
