import { Audit, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { completeWelcome, readWelcome, saveWelcomeStep, WELCOME_STEPS } from "@mosaic/instance";
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";

const WelcomeSchema = z
  .object({
    /** index of the step the person is on; kept on the server so a closed tab resumes there */
    step: z.number().int(),
    steps: z.array(z.string()),
    done: z.boolean(),
  })
  .meta({ id: "Welcome" });

const ProgressBodySchema = z
  .object({ step: z.number().int().min(0).max(WELCOME_STEPS.length) })
  .meta({ id: "WelcomeProgress" });

/** The first run of an account that did not set the installation up; the administrator has none */
@SessionOnly()
@Controller("welcome")
export class WelcomeController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  private async view(): Promise<z.output<typeof WelcomeSchema>> {
    const steps = [...WELCOME_STEPS];
    // theirs is the wizard of the installation
    if (RequestContext.current()?.administrator) return { step: steps.length, steps, done: true };
    const state = await readWelcome(this.prisma, RequestContext.userId());
    return { step: state.step, steps, done: state.completedAt !== null };
  }

  @Get()
  @Endpoint({
    operationId: "getWelcome",
    summary: "Where the personal first run stands",
    response: WelcomeSchema,
  })
  get(): Promise<z.output<typeof WelcomeSchema>> {
    return this.view();
  }

  @Audit({ skip: true })
  @Put("progress")
  @Endpoint({
    operationId: "setWelcomeStep",
    summary: "Remember the step the first run is on",
    response: WelcomeSchema,
  })
  async progress(
    @Body({ schema: ProgressBodySchema }) body: z.output<typeof ProgressBodySchema>,
  ): Promise<z.output<typeof WelcomeSchema>> {
    await saveWelcomeStep(this.prisma, RequestContext.userId(), body.step);
    return this.view();
  }

  @Audit({ action: "welcome.complete", category: "settings", resourceType: "onboarding" })
  @Post("complete")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "completeWelcome",
    summary: "Finish the personal first run",
    response: WelcomeSchema,
    status: HttpStatus.OK,
  })
  async complete(): Promise<z.output<typeof WelcomeSchema>> {
    await completeWelcome(this.prisma, RequestContext.userId());
    return this.view();
  }
}
