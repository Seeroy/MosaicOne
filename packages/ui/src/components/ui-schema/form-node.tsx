"use client";

import { applyFields, type FormNode } from "@mosaic/renderer";
import { SchemaFields, valuesOf } from "@mosaic/ui/components/schema-form";
import { Button } from "@mosaic/ui/components/ui/button";
import { useContext, useState } from "react";
import { OptionsContext } from "./options.ts";

export function SchemaForm({ node }: { node: FormNode }) {
  const { onAction } = useContext(OptionsContext);
  const [values, setValues] = useState(() => valuesOf(node.fields));
  const [busy, setBusy] = useState(false);
  const submit = async (): Promise<void> => {
    if (!onAction) return;
    const { tool, input } = node.submit.action;
    const base = typeof input === "object" && input !== null ? { ...input } : {};
    setBusy(true);
    try {
      await onAction({ tool, input: applyFields(base, node.fields, values) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="flex flex-col gap-3"
      {...(node.title ? { "aria-label": node.title } : {})}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {node.title && <p className="text-sm font-semibold">{node.title}</p>}
      <SchemaFields fields={node.fields} values={values} onChange={setValues} />
      <Button
        type="submit"
        variant="primary"
        className="self-start"
        loading={busy}
        disabled={!onAction}
      >
        {node.submit.label}
      </Button>
    </form>
  );
}
