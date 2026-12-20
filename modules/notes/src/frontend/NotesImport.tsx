import { Icon } from "@mosaic/ui/components/icon";
import { Card } from "@mosaic/ui/components/ui/card";
import { ImportFlow } from "./ImportFlow.tsx";
import { strings } from "./strings.ts";

/** The import as a card of its own, for the "Import" step of the first-run wizard */
export function NotesImport() {
  const t = strings();
  return (
    <Card className="gap-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Icon name="note" className="text-accent-text size-5" />
        {t.import.title}
      </h2>
      <ImportFlow />
    </Card>
  );
}
