"use client";

import type { FailedUpload } from "@/shared/drop/upload-each.ts";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

export function UploadFailures({ failed }: { failed: readonly FailedUpload[] }) {
  return (
    failed.length > 0 && (
      <ul className="flex flex-col gap-3">
        {failed.map((item) => (
          <li key={item.key} className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-[13px] font-medium">{item.name}</span>
            <ProblemNotice problem={item.problem} />
          </li>
        ))}
      </ul>
    )
  );
}
