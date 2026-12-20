"use client";

import { type Ask, type AskForm as Form, schemas } from "@mosaic/api-client";
import { SchemaFields, valuesOf } from "@mosaic/ui/components/schema-form";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { sentValues } from "./field-values.ts";
import type { AsksState } from "./useAsks";

/** Submitting the form is the confirmation */
export function AskForm({
  ask,
  form,
  state,
  close,
}: {
  ask: Ask;
  form: Form;
  state: AsksState;
  close: () => void;
}) {
  const t = useTranslations("asks");
  // the api words the missing value itself, only the fields are read from its schema
  const { fields } = schemas.zAskForm.parse(form);
  const [values, setValues] = useState(() => valuesOf(fields));
  const problem = state.problem?.id === ask.id ? state.problem.problem : null;
  const submit = async (): Promise<void> => {
    const sent = { intake: form.intake, values: sentValues(fields, values) };
    if (await state.record(ask.id, sent)) close();
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <SchemaFields fields={fields} values={values} onChange={setValues} />
      {problem && <ProblemNotice problem={problem} />}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="primary" loading={state.busy === ask.id}>
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
