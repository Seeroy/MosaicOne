// a slow module must not hold the others: it is skipped
const PROVIDER_TIMEOUT_MS = 3_000;

export function inTime<T>(answer: Promise<T>, what: string): Promise<T> {
  const timeout = Bun.sleep(PROVIDER_TIMEOUT_MS).then((): never => {
    throw new Error(`${what} timed out`);
  });
  return Promise.race([answer, timeout]);
}
