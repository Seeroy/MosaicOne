import type { Context } from "grammy";

/** What was forwarded was written by somebody else, so a command in it is no command of the owner */
export const writtenByOwner = (ctx: Context): boolean => ctx.message?.forward_origin === undefined;
