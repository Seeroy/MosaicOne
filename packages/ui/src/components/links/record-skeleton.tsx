/** Two lines of records still on their way */
export function RecordSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-1">
      {["w-2/3", "w-1/2"].map((width) => (
        <div
          key={width}
          className="flex min-h-12 animate-pulse items-center gap-3 px-2 motion-reduce:animate-none"
        >
          <div className="bg-surface-warm size-7 shrink-0 rounded-small" />
          <div className="flex flex-1 flex-col gap-1.5">
            <div className={`bg-surface-warm h-3.5 rounded-small ${width}`} />
            <div className="bg-surface-warm h-2.5 w-24 rounded-small" />
          </div>
        </div>
      ))}
    </div>
  );
}
