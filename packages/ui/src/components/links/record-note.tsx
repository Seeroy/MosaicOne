/** A quiet line where records would be: nothing linked, nothing found */
export function RecordNote({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-muted-foreground flex flex-col gap-0.5 px-2 py-2 text-[13px]">
      <p>{title}</p>
      {hint !== undefined && <p className="text-meta text-xs">{hint}</p>}
    </div>
  );
}
