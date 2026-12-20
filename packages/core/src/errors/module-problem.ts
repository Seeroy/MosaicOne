import { HttpException, HttpStatus } from "@nestjs/common";
import { AppError } from "./app-error.ts";
import { defineErrorCodes } from "./error-catalog.ts";
import type { ProblemParams, ProblemTexts } from "./problem-details.ts";

export const ModuleProblemErrors = defineErrorCodes({
  MODULE_ACTION_FAILED: {
    status: HttpStatus.CONFLICT,
    title: "The module could not carry this out",
  },
});

/** The hub sets the `mod.<slug>.` prefix, so a module never answers with a code of the core or of another module */
export class ModuleProblem extends HttpException {
  readonly code: string;

  constructor(
    slug: string,
    localCode: string,
    status: number,
    readonly params: ProblemParams,
    readonly texts: ProblemTexts,
    /** what the module said, for the assistant and the log; screens show `texts` */
    message: string,
    options: { cause?: unknown } = {},
  ) {
    super(message, status, { cause: options.cause });
    this.code = `mod.${slug}.${localCode}`;
  }
}

/** an error that already says what to show: a catalog code of the core or a declared one of a module */
export const isProblem = (error: unknown): error is AppError | ModuleProblem =>
  error instanceof AppError || error instanceof ModuleProblem;

/** the words of a module's code in one language, with its values put in */
export function moduleProblemText(
  problem: ModuleProblem,
  locale: string,
): { title: string; explanation: string; action: string } {
  const text = locale === "en" ? problem.texts.en : problem.texts.ru;
  const fill = (line: string): string =>
    line.replace(/\{(\w+)\}/g, (match, name: string) => String(problem.params[name] ?? match));
  return {
    title: fill(text.title),
    explanation: fill(text.explanation),
    action: fill(text.action),
  };
}
