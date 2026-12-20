"use client";

import { useState } from "react";

/** The round mark of a row in a ring of its tone: a picture, or the first letter of the name */
export function PillLogo({ name, src }: { name: string; src?: string | undefined }) {
  const [broken, setBroken] = useState<string>();
  return (
    <span
      aria-hidden="true"
      className="bg-surface-solid grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-(--tone) text-lg font-semibold"
    >
      {src === undefined || broken === src ? (
        <span className="uppercase">{[...name.trim()][0]}</span>
      ) : (
        <img src={src} alt="" onError={() => setBroken(src)} className="size-full object-cover" />
      )}
    </span>
  );
}
