import { AiErrors } from "@mosaic/ai";
import { AppError, type Database } from "@mosaic/core";
import { budgetWindows, exhaustedLimit } from "../budget.ts";
import { AgentErrors } from "../errors.ts";
import type { Hold, Reservations } from "../redis/reservations.ts";
import { automationTarget, exhaustedTarget, moduleTarget, spentOn } from "../spending-limits.ts";
import { readAiDisabled } from "./ai-state.ts";
import { reservePicture } from "./media.ts";
import type { ModuleAiCaller } from "./module-ai.ts";

export interface ModuleAiLimits {
  refusalOf(call: ModuleAiCaller, timeZone: string): Promise<AppError | null>;
  holdTokens(call: ModuleAiCaller, timeZone: string, estimate: number): Promise<Hold | AppError>;
  holdPicture(timeZone: string): Promise<Pick<Hold, "release"> | AppError>;
}

export function moduleAiLimits(prisma: Database, reservations: Reservations): ModuleAiLimits {
  /** Why a call is not let through: the switch of AI or a spent limit of the hub, the module or the automation */
  async function refusalOf(call: ModuleAiCaller, timeZone: string): Promise<AppError | null> {
    if (await readAiDisabled(prisma, call.userId)) return new AppError(AiErrors.AI_DISABLED);
    const hub = await exhaustedLimit(prisma, call.userId, timeZone);
    if (hub !== null) return new AppError(AgentErrors.AI_BUDGET_SPENT, { params: { limit: hub } });
    const { slug } = call.module;
    const own = await exhaustedTarget(prisma, call.userId, timeZone, moduleTarget(slug));
    if (own !== null) {
      return new AppError(AgentErrors.AI_MODULE_LIMIT_SPENT, {
        params: { module: slug, limit: own },
      });
    }
    if (call.automation === undefined) return null;
    const target = automationTarget(slug, call.automation);
    const run = await exhaustedTarget(prisma, call.userId, timeZone, target);
    return run === null
      ? null
      : new AppError(AgentErrors.AI_AUTOMATION_LIMIT_SPENT, {
          params: { module: slug, limit: run },
        });
  }

  /** Takes the tokens of the call out of the day of the module, or says that the day has no room for them */
  async function holdTokens(
    call: ModuleAiCaller,
    timeZone: string,
    estimate: number,
  ): Promise<Hold | AppError> {
    const { slug } = call.module;
    // held first and counted second: a call that has just finished shows in one of the two, never in neither
    const hold = await reservations.hold(`tokens:${call.userId}:${slug}`, estimate);
    const day = budgetWindows("month", timeZone, new Date());
    const used = await spentOn(prisma, call.userId, moduleTarget(slug), day.dayStart, day.dayEnd);
    if (used.tokens + hold.held <= call.dailyTokens) return hold;
    await hold.release();
    return new AppError(AgentErrors.AI_MODULE_TOKENS_SPENT, {
      params: { module: slug, limit: String(call.dailyTokens) },
    });
  }

  async function holdPicture(timeZone: string): Promise<Pick<Hold, "release"> | AppError> {
    const room = await reservePicture(prisma, reservations, timeZone);
    if (room.ok) return room;
    const params = { limit: String(room.limit) };
    return new AppError(AgentErrors.AI_IMAGE_LIMIT_SPENT, { params });
  }

  return { refusalOf, holdTokens, holdPicture };
}
