import { z } from "zod";

/** A read tool that prepared a draft for the owner, such as the day plan, names it in its result */
export const Proposed = z.object({ draftId: z.uuid() });
