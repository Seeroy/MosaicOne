import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { PlanBody } from "./PlanBody.tsx";
import type { Strings } from "./strings.ts";

/** The proposed day over the screen it was asked from; closed while `date` is null */
export function PlanDialog({
  date,
  t,
  onClose,
}: {
  date: string | null;
  t: Strings;
  onClose: () => void;
}) {
  return (
    <Dialog open={date !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto p-5 sm:max-w-xl">
        <DialogTitle>{t["plan.title"]}</DialogTitle>
        {date !== null && <PlanBody key={date} date={date} t={t} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
