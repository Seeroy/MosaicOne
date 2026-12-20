import type { ReactNode } from "react";

/** Records of one kind under a quiet heading */
export function RecordGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-0.5">
      <h3 className="text-meta px-2 font-mono text-[11px]">{title}</h3>
      {children}
    </section>
  );
}
