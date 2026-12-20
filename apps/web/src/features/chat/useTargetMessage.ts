"use client";

import { parseAsString, useQueryState } from "nuqs";
import { z } from "zod";

const Id = z.uuid();

/** From `?message=<id>`, `leave` goes back to the end */
export function useTargetMessage(): { target: string | null; leave(): void } {
  const [value, setValue] = useQueryState("message", parseAsString);
  return {
    target: Id.safeParse(value).data ?? null,
    leave: () => {
      if (value !== null) void setValue(null);
    },
  };
}
