const DAY_MS = 24 * 60 * 60 * 1000;

export interface SendGate {
  closed(now?: number): boolean;
  mark(now?: number): void;
}

// a failed send leaves no mark in the database, and without this it would be repeated every minute
export function createSendGate(): SendGate {
  let triedAt: number | undefined;
  return {
    closed: (now = Date.now()) => triedAt !== undefined && now - triedAt < DAY_MS,
    mark: (now = Date.now()) => {
      triedAt = now;
    },
  };
}
