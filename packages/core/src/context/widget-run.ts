import { AsyncLocalStorage } from "node:async_hooks";

/** redraws of the main screen repeat by themselves, so they may not spend money on a model (ADR-0060) */
export interface WidgetRun {
  /** aborts when the screen stopped waiting for the call */
  signal: AbortSignal;
}

const storage = new AsyncLocalStorage<WidgetRun>();

export const runForWidget = <T>(signal: AbortSignal, work: () => T): T =>
  storage.run({ signal }, work);

/** The widget run the code works for, undefined for every other call */
export const widgetRun = (): WidgetRun | undefined => storage.getStore();
