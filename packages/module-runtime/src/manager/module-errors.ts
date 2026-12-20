import { join } from "node:path";
import { AppError, ModuleProblem, ModuleProblemErrors, redact } from "@mosaic/core";
import {
  type Manifest,
  MODULE_ERROR_CODE,
  type ModuleErrorDeclarations,
  type ModuleErrorTexts,
  moduleErrorTexts,
  thrownModuleError,
} from "@mosaic/sdk";
import { Logger } from "@nestjs/common";

const MAX_LOCALE_BYTES = 256 * 1024;
const MAX_DETAIL = 500;

/** what a module may refuse with: the codes of its manifest and their words from its locales */
export interface ModuleErrorBook {
  declared: ModuleErrorDeclarations;
  texts: ReadonlyMap<string, ModuleErrorTexts>;
}

async function readLocale(dir: string, locale: string): Promise<unknown> {
  const file = Bun.file(join(dir, "locales", `${locale}.json`));
  if (!(await file.exists()) || file.size > MAX_LOCALE_BYTES) return {};
  return file.json().catch((): unknown => ({}));
}

/** the installer refuses a package with words missing, so here they are only logged */
export async function loadErrorBook(
  slug: string,
  dir: string,
  manifest: Pick<Manifest, "errors">,
): Promise<ModuleErrorBook> {
  if (Object.keys(manifest.errors).length === 0) return { declared: {}, texts: new Map() };
  const { texts, missing } = moduleErrorTexts(manifest.errors, {
    ru: await readLocale(dir, "ru"),
    en: await readLocale(dir, "en"),
  });
  for (const line of missing) new Logger(`mod:${slug}`).warn(line);
  return { declared: manifest.errors, texts };
}

/** An undeclared or untranslated code becomes MODULE_ACTION_FAILED with the redacted message; other errors pass */
export function explainModuleError(
  slug: string,
  book: ModuleErrorBook | undefined,
  error: unknown,
): unknown {
  const thrown = thrownModuleError(error);
  if (!thrown) return error;
  const declaration = book?.declared[thrown.code];
  const texts = book?.texts.get(thrown.code);
  if (!declaration || !texts) {
    // the code is the module's text: only a well-formed one goes into the log line
    const named = MODULE_ERROR_CODE.test(thrown.code) ? thrown.code : "of a malformed name";
    new Logger(`mod:${slug}`).warn(`error code ${named} is not declared or not translated`);
    return new AppError(ModuleProblemErrors.MODULE_ACTION_FAILED, {
      detail: redact(thrown.message).slice(0, MAX_DETAIL),
      cause: error,
    });
  }
  return new ModuleProblem(
    slug,
    thrown.code,
    declaration.status,
    thrown.params,
    texts,
    redact(thrown.message),
    { cause: error },
  );
}
