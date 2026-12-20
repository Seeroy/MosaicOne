"use client";

import { FieldError } from "@mosaic/ui/components/field-error";
import { useTranslations } from "next-intl";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { type Problem, toProblem } from "@/shared/api/problem";
import { type FieldRules, refusedFields } from "./field-errors";
import { useErrorMessage } from "./useErrorMessage";

export interface FieldState {
  /** spread on the control */
  control: { "aria-invalid"?: true; "aria-describedby"?: string };
  /** put under the control */
  error: ReactNode;
}

/** Focuses the first rejected field, errors without a field go to `rest` */
export function useFieldErrors<Field extends string>(
  error: unknown,
  rules: FieldRules<Field>,
): {
  form: RefObject<HTMLFormElement | null>;
  field(name: Field, id: string, hintId?: string): FieldState;
  rest: Problem | null;
} {
  const t = useTranslations("common");
  const problem = error ? toProblem(error) : null;
  const refused = refusedFields(problem, rules);
  const words = useErrorMessage(problem ?? { code: "INTERNAL" });
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (error) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  return {
    form,
    field(name, id, hintId) {
      const kind = refused.fields[name];
      if (!kind) return { control: hintId ? { "aria-describedby": hintId } : {}, error: null };
      const errorId = `${id}-error`;
      return {
        control: {
          "aria-invalid": true,
          "aria-describedby": hintId ? `${errorId} ${hintId}` : errorId,
        },
        // the api sends an English sentence per path, so we use our own text
        error: (
          <FieldError id={errorId}>
            {kind === "code" ? `${words.explanation} ${words.hint}` : t("fieldInvalid")}
          </FieldError>
        ),
      };
    },
    rest: refused.claimed ? null : problem,
  };
}
