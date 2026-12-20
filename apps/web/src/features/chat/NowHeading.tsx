"use client";

export function NowHeading({ title, count }: { title: string; count: number }) {
  return (
    <h3 className="text-meta flex justify-between text-[11px] font-semibold tracking-wide uppercase">
      {title}
      <span className="font-mono">{count}</span>
    </h3>
  );
}
