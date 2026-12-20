/** The tools of one run that are still going, oldest first, each by the words of its call */
export class RunningTools {
  private readonly running = new Map<string, string>();

  start(callId: string, title: string): void {
    this.running.set(callId, title);
  }

  finish(callId: string): void {
    this.running.delete(callId);
  }

  /** the newest one, or null when nothing runs */
  current(): string | null {
    let last: string | null = null;
    for (const title of this.running.values()) last = title;
    return last;
  }
}
