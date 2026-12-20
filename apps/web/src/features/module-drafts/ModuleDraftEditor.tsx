"use client";

import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { ModuleDraft } from "@mosaic/api-client";
import { applyFields } from "@mosaic/renderer";
import { valuesOf, SchemaFields } from "@mosaic/ui/components/schema-form";
import { Button } from "@mosaic/ui/components/ui/button";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { schemas } from "@mosaic/api-client";
import type { State } from "./ModuleDraftList";
import type { Payload } from "./useModuleDrafts";

export function ModuleDraftEditor({
  draft,
  state,
  close,
}: {
  draft: ModuleDraft;
  state: State;
  close: () => void;
}) {
  const t = useTranslations("moduleDrafts");
  const common = useTranslations("common");
  const [values, setValues] = useState(() => valuesOf(draft.fields));
  const problem = state.problem?.id === draft.id ? state.problem.problem : null;
  // the api returns `payload.<name>` with an English message, only the name is used
  const refused = (problem?.errors ?? []).map((error) => error.path.replace(/^payload\./, ""));
  const errors = Object.fromEntries(refused.map((name) => [name, common("fieldInvalid")]));
  // errors without a field stay in the notice
  const unplaced =
    refused.length === 0 ||
    refused.some((name) => !draft.fields.some((field) => field.name === name));
  const submit = async (): Promise<void> => {
    const next: Payload = schemas.zModuleDraftUpdate.parse({
      payload: applyFields(draft.payload, draft.fields, values),
    }).payload;
    if (await state.change(draft.id, next)) close();
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <SchemaFields fields={draft.fields} values={values} onChange={setValues} errors={errors} />
      {problem && unplaced && <ProblemNotice problem={problem} />}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="primary" loading={state.busy === draft.id}>
          <Check weight="bold" aria-hidden="true" />
          {t("apply")}
        </Button>
      </div>
    </form>
  );
}
