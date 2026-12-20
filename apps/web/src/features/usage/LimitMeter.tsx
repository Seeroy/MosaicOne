import { cn } from "@mosaic/ui/lib/utils";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function LimitMeter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const share = limit > 0 ? Math.min(Math.round((used / limit) * 100), 100) : 0;
  const over = limit > 0 && used >= limit;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={cn("text-xs", over ? "text-danger font-medium" : "text-muted-foreground")}>
        {label}
      </span>
      <Progress value={share} label={label} indicatorClassName={over ? "bg-danger" : "bg-chart"}>
        <span
          className="bg-foreground/40 absolute -top-0.5 left-[80%] h-2.5 w-px"
          aria-hidden="true"
        />
      </Progress>
    </div>
  );
}
