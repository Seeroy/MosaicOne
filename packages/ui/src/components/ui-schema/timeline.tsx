import type { Action, TimelineItem } from "@mosaic/renderer";
import { Card } from "@mosaic/ui/components/ui/card";
import { timelineLayout } from "./layout.ts";
import { TimelinePill } from "./timeline-pill.tsx";

/** overlapping items of the day get their own lanes */
export function Timeline({
  items,
  now,
  press,
}: {
  items: readonly TimelineItem[];
  now: string | undefined;
  press: ((action: Action) => void) | undefined;
}) {
  const layout = timelineLayout(items, now);
  const columns = (layout.to - layout.from) / 30;
  return (
    <Card className="p-4">
      <div className="overflow-x-auto">
        <div className="relative min-w-[640px] pt-5">
          <ul
            className="grid gap-y-1.5"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridAutoRows: "40px",
              backgroundImage: "linear-gradient(to right, var(--border) 1px, transparent 1px)",
              backgroundSize: `${200 / columns}% 100%`,
              minHeight: 40,
            }}
          >
            {layout.pills.map((pill) => (
              <TimelinePill
                key={`${pill.item.start}-${pill.item.title}-${pill.lane}`}
                pill={pill}
                press={press}
              />
            ))}
          </ul>
          {layout.now !== null && (
            <div
              className="pointer-events-none absolute inset-y-0"
              style={{ left: `${layout.now * 100}%` }}
            >
              <span className="bg-primary text-primary-foreground absolute top-0 -translate-x-1/2 rounded-full px-1.5 font-mono text-[10px]">
                {now}
              </span>
              <div className="bg-primary mt-4 h-[calc(100%-1rem)] w-0.5" />
            </div>
          )}
          <div className="text-meta flex justify-between pt-1.5 font-mono text-[11px]">
            {layout.hours.map((hour) => (
              <span key={hour}>{hour}</span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
