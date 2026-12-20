import { budgetWindows, spentBySource } from "@mosaic/agent";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  RequestContext,
  RateLimiter,
  takeAccountRate,
} from "@mosaic/core";
import {
  addFeedback,
  createJob,
  deleteJob,
  getJob,
  JOB_SOURCE,
  JobDeliverySchema,
  JobFormatSchema,
  type JobListing,
  listJobs,
  listRuns,
  runNow,
  updateJob,
} from "@mosaic/jobs";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { type JobView, num, auditShape, type RunView, toRunView, excerpt } from "./job-views.ts";
import {
  JobListSchema,
  JobViewSchema,
  CreateBodySchema,
  PatchBodySchema,
  JobRunViewSchema,
  JobRunListSchema,
  RunsQuery,
  JobRunDetailSchema,
  FeedbackBodySchema,
} from "./jobs.schemas.ts";

/** enough to tell runs apart, short enough for the adjustments */
const NOTE_FROM_RESULT_CHARS = 200;

const CALL_OUTPUT_CHARS = 600;

/** ADR-0015 */
@TokenSection("jobs")
@Controller("jobs")
export class JobsController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly limiter: RateLimiter,
  ) {}

  private async timeZone(): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: { timezone: true },
    });
    return user.timezone;
  }

  private async toView(listing: JobListing, timeZone: string): Promise<JobView> {
    const { job, schedule, lastRun } = listing;
    const month = budgetWindows("month", timeZone, new Date());
    return {
      id: job.id,
      title: job.title,
      instruction: job.instruction,
      adjustments: job.adjustments,
      rrule: job.rrule,
      time: job.time,
      timeZone: job.timeZone,
      skipHolidays: job.skipHolidays,
      modelRole: job.modelRole === "fast" ? "fast" : "chat",
      sources: job.sources,
      delivery: JobDeliverySchema.catch("main").parse(job.delivery),
      format: JobFormatSchema.catch("auto").parse(job.format),
      chatId: job.chatId,
      status: job.status,
      pauseReason: job.pauseReason,
      pausedUntil: job.pausedUntil,
      runBudgetRub: num(job.runBudgetRub),
      monthBudgetRub: num(job.monthBudgetRub),
      monthSpentRub: await spentBySource(
        this.prisma,
        job.userId,
        `${JOB_SOURCE}:${job.id}`,
        month.periodStart,
        month.periodEnd,
      ),
      consecutiveFailures: job.consecutiveFailures,
      nextRunAt: job.status === "active" && schedule && !schedule.done ? schedule.fireAt : null,
      lastRun: lastRun
        ? { id: lastRun.id, status: lastRun.status, reason: lastRun.reason, at: lastRun.createdAt }
        : null,
      createdAt: job.createdAt,
    };
  }

  private async viewOf(jobId: string): Promise<JobView> {
    const [listing, timeZone] = await Promise.all([
      listJobs(this.prisma).then((all) => all.find((item) => item.job.id === jobId)),
      this.timeZone(),
    ]);
    if (!listing)
      return this.toView(
        { job: await getJob(this.prisma, jobId), schedule: null, lastRun: null },
        timeZone,
      );
    return this.toView(listing, timeZone);
  }

  @Get()
  @Endpoint({
    operationId: "listJobs",
    summary: "Scheduled agent jobs with their next run and last result",
    response: JobListSchema,
  })
  async list(): Promise<z.output<typeof JobListSchema>> {
    const [listings, timeZone] = await Promise.all([listJobs(this.prisma), this.timeZone()]);
    return { jobs: await Promise.all(listings.map((item) => this.toView(item, timeZone))) };
  }

  @Audit({ action: "job.create", category: "job", resourceType: "job" })
  @Post()
  @Endpoint({
    operationId: "createJob",
    summary: "Create a scheduled agent job",
    response: JobViewSchema,
    status: HttpStatus.CREATED,
  })
  async create(
    @Body({ schema: CreateBodySchema }) body: z.output<typeof CreateBodySchema>,
  ): Promise<JobView> {
    const timeZone = await this.timeZone();
    const job = await createJob(this.prisma, { userId: RequestContext.userId(), timeZone }, body);
    RequestContext.auditNote({
      resourceId: job.id,
      resourceName: job.title,
      changes: diffChanges(null, auditShape(job)),
    });
    return this.viewOf(job.id);
  }

  @Get(":id")
  @Endpoint({ operationId: "getJob", summary: "One scheduled agent job", response: JobViewSchema })
  getOne(@Param("id", { schema: idParam }) jobId: string): Promise<JobView> {
    return this.viewOf(jobId);
  }

  @Audit({ action: "job.update", category: "job", resourceType: "job" })
  @Patch(":id")
  @Endpoint({
    operationId: "updateJob",
    summary: "Change a job, pause it or switch it on again",
    response: JobViewSchema,
  })
  async update(
    @Param("id", { schema: idParam }) jobId: string,
    @Body({ schema: PatchBodySchema }) patch: z.output<typeof PatchBodySchema>,
  ): Promise<JobView> {
    const { before, after } = await updateJob(this.prisma, jobId, patch);
    RequestContext.auditNote({
      resourceId: after.id,
      resourceName: after.title,
      changes: diffChanges(auditShape(before), auditShape(after)),
    });
    return this.viewOf(jobId);
  }

  @Audit({ action: "job.delete", category: "job", resourceType: "job" })
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteJob",
    summary: "Delete a job with its journal; what it delivered stays in the chat",
    status: HttpStatus.NO_CONTENT,
  })
  async remove(@Param("id", { schema: idParam }) jobId: string): Promise<void> {
    const job = await deleteJob(this.prisma, jobId);
    RequestContext.auditNote({ resourceId: job.id, resourceName: job.title });
  }

  @Audit({ action: "job.run", category: "job", resourceType: "job" })
  @Post(":id/run")
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "runJobNow",
    summary: "Queue a run now; the result arrives as a notification and a chat message",
    response: JobRunViewSchema,
    status: HttpStatus.ACCEPTED,
  })
  async run(@Param("id", { schema: idParam }) jobId: string): Promise<RunView> {
    await takeAccountRate(
      { prisma: this.prisma, limiter: this.limiter },
      RequestContext.userId(),
      "runs",
    );
    const run = await runNow(this.prisma, jobId);
    RequestContext.auditNote({ resourceId: jobId, details: { jobRunId: run.id } });
    return toRunView(run);
  }

  @Get(":id/runs")
  @Endpoint({
    operationId: "listJobRuns",
    summary: "The journal of a job: runs with status, cost and result, newest first",
    response: JobRunListSchema,
  })
  async runs(
    @Param("id", { schema: idParam }) jobId: string,
    @Query({ schema: RunsQuery }) query: z.output<typeof RunsQuery>,
  ): Promise<z.output<typeof JobRunListSchema>> {
    return { runs: (await listRuns(this.prisma, jobId, query.limit)).map(toRunView) };
  }

  @Get(":id/runs/:runId")
  @Endpoint({
    operationId: "getJobRun",
    summary: "One run with the tools the agent called",
    response: JobRunDetailSchema,
  })
  async runDetail(
    @Param("id", { schema: idParam }) jobId: string,
    @Param("runId", { schema: idParam }) runId: string,
  ): Promise<z.output<typeof JobRunDetailSchema>> {
    await getJob(this.prisma, jobId);
    const run = await this.prisma.jobRun.findFirst({ where: { id: runId, jobId } });
    if (!run) throw new AppError(CommonErrors.NOT_FOUND);
    const calls = run.agentRunId
      ? await this.prisma.toolCall.findMany({
          where: { runId: run.agentRunId },
          orderBy: { createdAt: "asc" },
        })
      : [];
    const agentRun = run.agentRunId
      ? await this.prisma.agentRun.findUnique({
          where: { id: run.agentRunId },
          select: { conversationId: true },
        })
      : null;
    return {
      ...toRunView(run),
      conversationId: agentRun?.conversationId ?? null,
      toolCalls: calls.map((call) => ({
        id: call.id,
        name: call.name,
        title: call.title,
        kind: call.kind,
        status: call.status,
        outputText: excerpt(call.output, CALL_OUTPUT_CHARS),
      })),
    };
  }

  private async noteOfRun(jobId: string, jobRunId: string): Promise<string> {
    const run = await this.prisma.jobRun.findFirst({
      where: { id: jobRunId, jobId },
      select: { result: true, createdAt: true },
    });
    if (!run) throw new AppError(CommonErrors.NOT_FOUND);
    const result = run.result.replace(/\s+/g, " ").trim();
    const day = run.createdAt.toISOString().slice(0, 10);
    return `the result of ${day}: ${result}`.slice(0, NOTE_FROM_RESULT_CHARS);
  }

  @Audit({ action: "job.feedback", category: "job", resourceType: "job" })
  @Post(":id/feedback")
  @Endpoint({
    operationId: "addJobFeedback",
    summary: '"Not this" or "more like this": added to what the next run is told',
    response: JobViewSchema,
  })
  async feedback(
    @Param("id", { schema: idParam }) jobId: string,
    @Body({ schema: FeedbackBodySchema }) body: z.output<typeof FeedbackBodySchema>,
  ): Promise<JobView> {
    const note = body.note ?? (await this.noteOfRun(jobId, body.jobRunId ?? ""));
    const job = await addFeedback(this.prisma, jobId, body.kind, note);
    RequestContext.auditNote({
      resourceId: job.id,
      resourceName: job.title,
      details: { kind: body.kind },
    });
    return this.viewOf(jobId);
  }
}
