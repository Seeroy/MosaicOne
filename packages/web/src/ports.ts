/** `guardedFetch` of the core in production, a plain `fetch` against a local fake in tests */
export type Fetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** Where fetched pages, robots rules and search results are kept between calls */
export interface WebCache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

/** Spaces requests to one host so the reader stays polite */
export interface DomainLimiter {
  wait(host: string, signal?: AbortSignal): Promise<void>;
}

const MAX_ENTRIES = 500;

export class MemoryWebCache implements WebCache {
  private readonly entries = new Map<string, { value: string; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  get(key: string): Promise<string | null> {
    const entry = this.entries.get(key);
    if (!entry) return Promise.resolve(null);
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return Promise.resolve(null);
    }
    return Promise.resolve(entry.value);
  }

  set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + ttlSeconds * 1000 });
    // Map keeps insertion order, so the first key is the oldest
    if (this.entries.size > MAX_ENTRIES) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
    return Promise.resolve();
  }
}

const sleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });

/** Each caller gets the next free slot of its host, `intervalMs` after the previous one; per process */
export class MemoryDomainLimiter implements DomainLimiter {
  private readonly nextSlot = new Map<string, number>();

  constructor(
    private readonly intervalMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  async wait(host: string, signal?: AbortSignal): Promise<void> {
    const start = Math.max(this.now(), this.nextSlot.get(host) ?? 0);
    this.nextSlot.set(host, start + this.intervalMs);
    const delay = start - this.now();
    if (delay > 0) await sleep(delay, signal);
  }
}
