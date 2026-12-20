import { runForWidget } from "@mosaic/core";
import { z } from "zod";

export const TIMED_OUT = Symbol("timed out");

/** the shape a refused ctx.ai call has inside a widget run, for both kinds of module */
const AiRefusalSchema = z.object({
  refusal: z.object({ code: z.literal("AI_REFUSED_IN_WIDGET") }),
});

export const askedModel = (error: unknown): boolean => AiRefusalSchema.safeParse(error).success;

/** Runs a call as one of a widget: no model, and a signal that fires once the screen stops waiting */
export async function withinWidgetRun<T>(
  work: () => Promise<T>,
  ms: number,
): Promise<T | typeof TIMED_OUT> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => {
      resolve(TIMED_OUT);
      controller.abort(new Error("The widget stopped waiting"));
    }, ms);
  });
  try {
    return await Promise.race([limit, runForWidget(controller.signal, work)]);
  } finally {
    clearTimeout(timer);
  }
}
