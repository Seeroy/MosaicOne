import { createEndpointGuard, replaceStrictGuards } from "../endpoint-guard.ts";

/** Lets the strict guards of this process reach local fixtures; returns what puts the real ones back */
export function allowLocalFixtures(): () => void {
  replaceStrictGuards((options) =>
    createEndpointGuard({ allowHttp: options.allowHttp, allowPrivate: true }),
  );
  return () => replaceStrictGuards(null);
}

/** Runs `work` with the guards as production builds them, whatever the test process replaced */
export async function withProductionGuards<T>(work: () => Promise<T>): Promise<T> {
  const restore = allowLocalFixtures();
  restore();
  try {
    return await work();
  } finally {
    allowLocalFixtures();
  }
}
