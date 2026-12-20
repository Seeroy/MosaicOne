import {
  Audit,
  type Database,
  Endpoint,
  InjectPrisma,
  recordAudit,
  RequestContext,
} from "@mosaic/core";
import {
  createTask,
  getTask,
  listTasks,
  pauseTask,
  resumeTask,
  setTaskLevel,
  stopTask,
  TASK_REASONS,
  TaskFieldsSchema,
  taskDetail,
  type TaskRow,
  taskView,
} from "@mosaic/jobs";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { ConfirmationLevelSchema } from "../agent/conversation.schemas.ts";
import { PlanStepViewSchema } from "../agent/agent.schemas.ts";
import { SessionOnly, TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";

const TaskViewSchema = z
  .object({
    id: z.uuid(),
    /** the chat the task was started in and reports to */
    conversationId: z.uuid(),
    title: z.string(),
    goal: z.string(),
    doneWhen: z.string(),
    status: z.enum(["active", "paused", "done", "stopped"]),
    /** why it is paused or how it ended; null while active or done */
    reason: z.enum(TASK_REASONS).nullable(),
    /** how much the task writes without a card (ADR-0047) */
    confirmation: ConfirmationLevelSchema,
    budgetRub: z.number(),
    /** what counts against the limit, an assumed price of unpriced calls included */
    spentRub: z.number(),
    unpriced: z.boolean(),
    timeLimitMinutes: z.number().int(),
    deadlineAt: z.date(),
    maxRuns: z.number().int(),
    runs: z.number().int(),
    reportEveryMinutes: z.number().int(),
    stepsDone: z.number().int(),
    stepsTotal: z.number().int(),
    /** the last report of the agent */
    summary: z.string(),
    /** a run is going right now */
    working: z.boolean(),
    /** cards of the task that wait for the owner */
    waiting: z.number().int(),
    createdAt: z.date(),
    finishedAt: z.date().nullable(),
  })
  .meta({ id: "BackgroundTask" });

const TaskListSchema = z
  .object({ tasks: z.array(TaskViewSchema) })
  .meta({ id: "BackgroundTaskList" });

const TaskDetailSchema = TaskViewSchema.extend({
  /** what the agent keeps between runs */
  notes: z.string(),
  plan: z.array(PlanStepViewSchema),
  /** what the runs changed or propose to, newest first */
  writes: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      title: z.string(),
      status: z.enum(["pending", "ok", "error", "declined", "expired", "undone"]),
      undoable: z.boolean(),
      withoutCard: z.boolean(),
      createdAt: z.date(),
    }),
  ),
}).meta({ id: "BackgroundTaskDetail" });

// the level is not a field of a new task: it is switched on apart, from a session only
const CreateBodySchema = TaskFieldsSchema.extend({ conversationId: z.uuid() }).meta({
  id: "CreateBackgroundTask",
});
const LevelBodySchema = z
  .object({ level: ConfirmationLevelSchema })
  .meta({ id: "BackgroundTaskLevel" });
const ListQuerySchema = z.object({
  conversationId: z.uuid().optional(),
  /** only the tasks that ended, however long ago */
  finished: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

type View = z.output<typeof TaskViewSchema>;

@TokenSection("chats")
@Controller("background-tasks")
export class BackgroundTasksController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  private noted(task: TaskRow): Promise<View> {
    RequestContext.auditNote({ resourceId: task.id, resourceName: task.title });
    return taskView(this.prisma, task);
  }

  @Get()
  @Endpoint({
    operationId: "listBackgroundTasks",
    summary: "Background tasks that are going on or ended in the last day, or the ended ones alone",
    response: TaskListSchema,
  })
  async list(
    @Query({ schema: ListQuerySchema }) query: z.output<typeof ListQuerySchema>,
  ): Promise<z.output<typeof TaskListSchema>> {
    const tasks = await listTasks(this.prisma, query);
    return { tasks: await Promise.all(tasks.map((task) => taskView(this.prisma, task))) };
  }

  @Audit({ action: "background_task.create", category: "background-tasks" })
  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Endpoint({
    operationId: "createBackgroundTask",
    summary: "Start a background task reporting into a conversation; the worker runs it",
    response: TaskViewSchema,
    status: HttpStatus.ACCEPTED,
  })
  async create(
    @Body({ schema: CreateBodySchema }) body: z.output<typeof CreateBodySchema>,
  ): Promise<View> {
    const { conversationId, ...fields } = body;
    return this.noted(
      await createTask(this.prisma, { userId: RequestContext.userId(), conversationId, fields }),
    );
  }

  @Get(":id")
  @Endpoint({
    operationId: "getBackgroundTask",
    summary: "One background task with its plan, notes and writes",
    response: TaskDetailSchema,
  })
  async one(
    @Param("id", { schema: idParam }) taskId: string,
  ): Promise<z.output<typeof TaskDetailSchema>> {
    const task = await getTask(this.prisma, taskId);
    const [view, detail] = await Promise.all([
      taskView(this.prisma, task),
      taskDetail(this.prisma, task),
    ]);
    return { ...view, ...detail };
  }

  @Audit({ action: "background_task.pause", category: "background-tasks" })
  @Post(":id/pause")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "pauseBackgroundTask",
    summary: "Pause a task; a run that is going is cut short",
    response: TaskViewSchema,
  })
  async pause(@Param("id", { schema: idParam }) taskId: string): Promise<View> {
    return this.noted(await pauseTask(this.prisma, taskId));
  }

  @Audit({ action: "background_task.resume", category: "background-tasks" })
  @Post(":id/resume")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "resumeBackgroundTask",
    summary: "Let a paused task go on; the time spent on pause is given back",
    response: TaskViewSchema,
  })
  async resume(@Param("id", { schema: idParam }) taskId: string): Promise<View> {
    return this.noted(await resumeTask(this.prisma, taskId));
  }

  @Audit({ action: "background_task.stop", category: "background-tasks" })
  @Post(":id/stop")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "stopBackgroundTask",
    summary: "End a task for good; cards of writes it proposed stay for the owner",
    response: TaskViewSchema,
  })
  async stop(@Param("id", { schema: idParam }) taskId: string): Promise<View> {
    return this.noted(await stopTask(this.prisma, taskId));
  }

  // only the owner may raise the level: no token, tool or message gets here (ADR-0047)
  @SessionOnly()
  @Audit({ skip: true })
  @Put(":id/confirmation")
  @Endpoint({
    operationId: "setBackgroundTaskLevel",
    summary: "Set how much the task writes without a card",
    response: TaskViewSchema,
  })
  async confirmation(
    @Param("id", { schema: idParam }) taskId: string,
    @Body({ schema: LevelBodySchema }) body: z.output<typeof LevelBodySchema>,
  ): Promise<View> {
    const { task, before } = await setTaskLevel(this.prisma, taskId, body.level);
    if (before !== body.level) {
      const store = RequestContext.current();
      await recordAudit(this.prisma, {
        userId: RequestContext.userId(),
        action: "background_task.confirmation",
        category: "background-tasks",
        source: store?.channel ?? "web",
        actor: "owner",
        resourceType: "background_task",
        resourceId: task.id,
        resourceName: task.title,
        changes: [{ field: "confirmation", from: before, to: body.level }],
        result: "success",
        ip: store?.ip,
        sessionId: store?.sessionId,
      });
    }
    return taskView(this.prisma, task);
  }
}
