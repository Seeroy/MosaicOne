import { useState } from "react";
import { useHost } from "./host-context.ts";
import type { ActionOutcome, ModuleAction } from "./host-types.ts";

function useBusy<Args extends unknown[]>(
  work: (...args: Args) => Promise<ActionOutcome>,
): [(...args: Args) => Promise<ActionOutcome>, boolean] {
  const [running, setRunning] = useState(0);
  const run = async (...args: Args): Promise<ActionOutcome> => {
    setRunning((count) => count + 1);
    try {
      return await work(...args);
    } finally {
      setRunning((count) => count - 1);
    }
  };
  return [run, running > 0];
}

/** Buttons of a module screen: reads and reversible writes run at once, the rest waits for the owner's yes */
export function useAction(): {
  run: (action: ModuleAction) => Promise<ActionOutcome>;
  busy: boolean;
} {
  const host = useHost();
  const [run, busy] = useBusy((action: ModuleAction) => host.run(action));
  return { run, busy };
}

/** A record the owner looks at before it is written: the card of the draft opens with Save, Edit and Decline */
export function useDraft(entity: string): {
  propose: (payload: Readonly<Record<string, unknown>>) => Promise<ActionOutcome>;
  busy: boolean;
} {
  const host = useHost();
  const [propose, busy] = useBusy((payload: Readonly<Record<string, unknown>>) =>
    host.propose(entity, payload),
  );
  return { propose, busy };
}
