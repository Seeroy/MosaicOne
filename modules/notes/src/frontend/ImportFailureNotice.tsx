import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import type { ImportFailure } from "./import-api.ts";
import type { Strings } from "./strings.ts";

export function ImportFailureNotice({
  t,
  code,
  onRetry,
}: {
  t: Strings;
  code: ImportFailure;
  onRetry: () => void;
}) {
  const words = t.errors[code];
  return (
    <ErrorNotice
      title={words.title}
      explanation={words.explanation}
      hint={words.action}
      action={t.import.retry}
      onAction={onRetry}
      details={{ label: t.import.details, code, requestIdLabel: t.import.request }}
    />
  );
}
