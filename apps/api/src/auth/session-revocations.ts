import { Injectable } from "@nestjs/common";
import { filter, map, type Observable, Subject } from "rxjs";

type Ended = { sessionId: string } | { userId: string };

/** Tells open streams that their session or account was ended; one api process serves them all */
@Injectable()
export class SessionRevocations {
  private readonly ended = new Subject<Ended>();

  publish(sessionIds: readonly string[]): void {
    for (const sessionId of sessionIds) this.ended.next({ sessionId });
  }

  /** every stream of the account, whatever opened it */
  publishAccount(userId: string): void {
    this.ended.next({ userId });
  }

  /** Emits once the session or the account ends */
  of(sessionId: string | undefined, userId: string): Observable<void> {
    return this.ended.pipe(
      filter((end) => ("userId" in end ? end.userId === userId : end.sessionId === sessionId)),
      map(() => undefined),
    );
  }
}
