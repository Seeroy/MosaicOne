import { Audit, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import {
  finishTour,
  passTourStep,
  readTour,
  restartTour,
  type TourState,
} from "./tour-progress.ts";
import { TourSchema } from "./tour.schemas.ts";

const StepBodySchema = z
  .object({
    /** the id of a step of the web, `module:<slug>` for the step of a module */
    step: z
      .string()
      .max(48)
      .regex(/^[a-z][a-z0-9-]*(:[a-z][a-z0-9-]*)?$/),
  })
  .meta({ id: "TourStepPassed" });

const FinishBodySchema = z
  .object({ skipped: z.boolean().describe("The owner skipped what was left") })
  .meta({ id: "TourFinish" });

const AUDIT = { category: "settings", resourceType: "tour" } as const;

@SessionOnly()
@Controller("tour")
export class TourController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  @Get()
  @Endpoint({
    operationId: "getTour",
    summary: "Which steps of the tour the owner has passed",
    response: TourSchema,
  })
  get(): Promise<TourState> {
    return readTour(this.prisma);
  }

  // a place in a walk through the screens, like the step of the wizard, not an action of the owner
  @Audit({ skip: true })
  @Post("steps")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "passTourStep",
    summary: "Remember that a step was shown or skipped",
    response: TourSchema,
    status: HttpStatus.OK,
  })
  pass(
    @Body({ schema: StepBodySchema }) body: z.output<typeof StepBodySchema>,
  ): Promise<TourState> {
    return passTourStep(this.prisma, body.step);
  }

  @Audit({ action: "tour.finish", ...AUDIT })
  @Post("finish")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "finishTour",
    summary: "Close the tour for good, at its end or by skipping it",
    response: TourSchema,
    status: HttpStatus.OK,
  })
  finish(
    @Body({ schema: FinishBodySchema }) body: z.output<typeof FinishBodySchema>,
  ): Promise<TourState> {
    RequestContext.auditNote({ details: { skipped: body.skipped } });
    return finishTour(this.prisma);
  }

  @Audit({ action: "tour.restart", ...AUDIT })
  @Post("restart")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "restartTour",
    summary: "Take the tour again from the start",
    response: TourSchema,
    status: HttpStatus.OK,
  })
  restart(): Promise<TourState> {
    return restartTour(this.prisma);
  }
}
