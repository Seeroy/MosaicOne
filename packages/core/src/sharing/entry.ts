import { AsyncLocalStorage } from "node:async_hooks";
import { RequestContext } from "../context/request-context.ts";

/** what one call into a module may open of what others shared with its user (ADR-0079) */
export interface ShareOpening {
  /** a write may be opened where the grant gives one */
  write: boolean;
  /** only what the owner lets the assistant of the recipient read */
  assistant: boolean;
  /** set by whoever listens: the call found something shared, so what it returns may carry other people's words */
  seen?: ShareSeen | undefined;
}

export interface ShareSeen {
  opened: boolean;
}

/** something the person does themselves: a screen, a route, a button */
export const PERSON_SHARES: ShareOpening = { write: true, assistant: false };
/** a search or a look at a record by the person */
export const PERSON_READS: ShareOpening = { write: false, assistant: false };
/** a tool of the assistant that nobody has confirmed */
export const ASSISTANT_READS: ShareOpening = { write: false, assistant: true };
/** a card the person confirmed, and its "Undo" */
export const ASSISTANT_CONFIRMED: ShareOpening = { write: true, assistant: true };

const storage = new AsyncLocalStorage<ShareOpening>();

/** the only way shared data opens: whoever does not ask for it gets none */
export function openingShares<T>(opening: ShareOpening, work: () => T): T {
  // tokens of the API open nothing in the first version
  if (RequestContext.current()?.tokenId !== undefined) return withoutShares(work);
  return storage.run(opening, work);
}

export const withoutShares = <T>(work: () => T): T => storage.exit(work);

export const shareOpening = (): ShareOpening | undefined => storage.getStore();
