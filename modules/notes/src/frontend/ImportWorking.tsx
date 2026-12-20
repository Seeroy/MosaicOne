import { Icon } from "@mosaic/ui/components/icon";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function ImportWorking({ label, percent }: { label: string; percent?: number }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Icon name="timer" className="motion-safe:animate-pulse" />
        {label}
      </p>
      <Progress value={percent ?? null} className="h-1" />
    </div>
  );
}
