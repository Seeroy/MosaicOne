import { useNavigate } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowSquareOut } from "@phosphor-icons/react";
import type { Strings } from "./strings.ts";
import type { TaskCard } from "./tasks-api.ts";

/** Back to the record the task is kept for, such as a lab of Study */
export function TaskSourceLink({
  source,
  dirty,
  t,
}: {
  source: NonNullable<TaskCard["source"]>;
  /** leaving would lose what was typed, so the button waits for a save */
  dirty: boolean;
  t: Strings;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={dirty} onClick={() => navigate(source.path)}>
        <ArrowSquareOut weight="duotone" aria-hidden="true" />
        {t.openSource.replace("{name}", source.label)}
      </Button>
      <p className="text-meta text-xs">{dirty ? t.saveFirst : t.sourceHint}</p>
    </div>
  );
}
