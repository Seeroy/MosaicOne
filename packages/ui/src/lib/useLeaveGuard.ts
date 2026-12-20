import { useState } from "react";

/** holds a way out of a window with unsaved changes until the owner agrees to lose them */
export function useLeaveGuard(held: boolean): {
  asking: boolean;
  guard: (go: () => void) => void;
  stay: () => void;
  discard: () => void;
} {
  const [pending, setPending] = useState<{ go: () => void } | null>(null);
  return {
    asking: pending !== null,
    guard: (go) => {
      if (held) setPending({ go });
      else go();
    },
    stay: () => setPending(null),
    discard: () => {
      setPending(null);
      pending?.go();
    },
  };
}
