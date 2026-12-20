/** How long a tool that queued work is waited for before the answer goes on without it */
export const LONG_WAIT_MS = 2 * 60 * 1000;

/** if the wait runs out the work goes on and its result arrives later as a message */
export class LongOperation {
  constructor(
    /** a few words for the message that reports the outcome */
    readonly label: string,
    readonly done: Promise<unknown>,
  ) {
    // whoever waits reads the failure from `done`; this only keeps an unwatched one from crashing the process
    done.catch(() => undefined);
  }
}

export type Waited = { finished: true; value: unknown } | { finished: false };

/** The result if it comes in time; a stop of the owner ends the waiting, not the operation */
export async function awaitOperation(
  operation: LongOperation,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<Waited> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop: (() => void) | undefined;
  const gaveUp = new Promise<Waited>((resolve) => {
    if (signal.aborted) return resolve({ finished: false });
    timer = setTimeout(() => resolve({ finished: false }), timeoutMs);
    stop = (): void => resolve({ finished: false });
    signal.addEventListener("abort", stop, { once: true });
  });
  try {
    return await Promise.race([
      operation.done.then((value): Waited => ({ finished: true, value })),
      gaveUp,
    ]);
  } finally {
    clearTimeout(timer);
    if (stop) signal.removeEventListener("abort", stop);
  }
}
