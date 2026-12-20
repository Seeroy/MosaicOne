import type { JsonObject } from "./common.ts";

export interface DefinedEvent<Payload> {
  readonly type: string;
  readonly version: number;
  emit(payload: Payload, options: { userId: string }): Promise<void>;
}

/** A change somebody published, as a subscriber gets it */
export interface ModuleEvent {
  id: string;
  /** `notes.created`; a subscription names it with the publisher's id in front, `mosaic.notes/notes.created` */
  type: string;
  userId: string;
  /** `core` or the id of the module that published it */
  source: string;
  occurredAt: string;
  payload: JsonObject;
}

export type ModuleEventHandler = (event: ModuleEvent) => Promise<void> | void;
