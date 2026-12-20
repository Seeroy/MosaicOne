import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import type { ImportDetail } from "./import-api.ts";
import { fill } from "./import-fill.ts";
import type { Strings } from "./strings.ts";

export function ImportDone({
  t,
  job,
  onAgain,
}: {
  t: Strings;
  job: ImportDetail;
  onAgain: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p role="status" className="flex items-center gap-2 text-sm font-medium">
        <Icon name="check-circle" className="text-success size-5" />
        {fill(t.import.done, { count: job.created })}
      </p>
      {job.attached > 0 && (
        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <Icon name="paperclip" />
          {fill(t.import.attached, { count: job.attached })}
        </p>
      )}
      {job.unsaved > 0 && (
        <p className="text-danger flex items-center gap-2 text-sm">
          <Icon name="warning" />
          {fill(t.import.unsaved, { count: job.unsaved })}
        </p>
      )}
      <Button variant="ghost" size="sm" onClick={onAgain}>
        <ArrowCounterClockwise weight="bold" aria-hidden="true" />
        {t.import.again}
      </Button>
    </div>
  );
}
