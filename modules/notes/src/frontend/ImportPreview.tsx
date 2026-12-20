import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import type { ImportDetail } from "./import-api.ts";
import { fill } from "./import-fill.ts";
import type { Strings } from "./strings.ts";

export function ImportPreview({
  t,
  found,
  onApply,
  onCancel,
}: {
  t: Strings;
  found: ImportDetail;
  onApply: () => void;
  onCancel: () => void;
}) {
  const fresh = found.found - found.known;
  const counts = [
    [t.import.found, found.found],
    [t.import.fresh, fresh],
    [t.import.known, found.known],
    [t.import.trashed, found.trashed],
    [t.import.empty, found.empty],
    [t.import.attachments, found.attachments - found.lost],
    [t.import.lost, found.lost],
    [t.import.broken, found.broken],
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-meta truncate font-mono text-xs">{found.fileName}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        {counts
          .filter(([, value], index) => index < 2 || value > 0)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-mono">{value}</dd>
            </div>
          ))}
      </dl>
      {found.sample.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-xs">{t.import.sample}</p>
          <ul className="flex flex-col gap-0.5">
            {found.sample.map((title, index) => (
              // two notes may carry the same title
              <li key={`${index}:${title}`} className="flex items-center gap-2 text-sm">
                <Icon name="note" className="text-meta" />
                <span className="truncate">{title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {fresh === 0 && <p className="text-sm">{t.import.nothingNew}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t.import.cancel}
        </Button>
        {fresh > 0 && (
          <Button variant="primary" size="sm" onClick={onApply}>
            <Icon name="check" />
            {fill(t.import.apply, { count: fresh })}
          </Button>
        )}
      </div>
    </div>
  );
}
