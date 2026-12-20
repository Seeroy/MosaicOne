"use client";

export function GhostBox({
  color,
  minutes,
  place,
  label,
}: {
  color: string;
  minutes: { startMin: number; endMin: number };
  place: (segment: { startMin: number; endMin: number }) => { top: number; height: number } | null;
  label: (minutes: number) => string;
}) {
  const box = place(minutes);
  if (!box) return null;
  return (
    <div
      data-cal={color}
      className="rounded-small pointer-events-none absolute inset-x-0.5 z-20 border-2 border-dashed border-(--c) bg-[color-mix(in_oklab,var(--c)_22%,transparent)] px-1.5 py-0.5"
      style={box}
    >
      <span className="font-mono text-[11px] font-medium">
        {label(minutes.startMin)}–{label(minutes.endMin % 1440)}
      </span>
    </div>
  );
}
