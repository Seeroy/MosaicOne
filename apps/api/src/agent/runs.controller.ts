import { type Database, Endpoint, InjectPrisma, InjectRedis, RequestContext } from "@mosaic/core";
import { followRun, type StoredEvent } from "@mosaic/agent/redis";
import {
  type CanActivate,
  type ExecutionContext,
  Controller,
  Get,
  Headers,
  Injectable,
  HttpCode,
  HttpStatus,
  type MessageEvent,
  Param,
  Post,
  Sse,
  UseGuards,
} from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import type { Redis } from "ioredis";
import { finalize, interval, map, merge, Observable, Subject, takeUntil } from "rxjs";
import { z } from "zod";
import { SessionRevocations } from "../auth/session-revocations.ts";
import { RunViewSchema } from "./agent.schemas.ts";
import { ConversationsService } from "./conversations.service.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { toolCallView } from "./tool-call-view.ts";
import { idParam } from "../http/params.ts";
import { StreamSlots } from "../http/stream-slots.ts";

/** checked before the stream starts, inside the handler the SSE headers may win and the client gets 200 */
@Injectable()
class RunVisibleGuard implements CanActivate {
  constructor(private readonly conversations: ConversationsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<{ params: Record<string, string | undefined> }>();
    const runId = idParam.safeParse(request.params["id"]);
    // a malformed id is left to the pipe of the handler, which answers 400
    if (runId.success) await this.conversations.run(runId.data);
    return true;
  }
}

@TokenSection("chats")
@Controller()
export class RunsController {
  constructor(
    private readonly conversations: ConversationsService,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly revocations: SessionRevocations,
    private readonly slots: StreamSlots,
  ) {}

  @Get("runs/:id")
  @Endpoint({
    operationId: "getRun",
    summary: "State of a run and its tool calls",
    response: RunViewSchema,
  })
  async run(
    @Param("id", { schema: idParam }) runId: string,
  ): Promise<z.output<typeof RunViewSchema>> {
    const run = await this.conversations.run(runId);
    return {
      id: run.id,
      status: run.status,
      steps: run.steps,
      errorCode: run.errorCode,
      errorParams: z
        .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
        .nullable()
        .catch(null)
        .parse(run.errorParams),
      errorDetail: run.errorDetail,
      toolCalls: run.toolCalls.filter((call) => call.kind !== "read").map(toolCallView),
    };
  }

  @Post("runs/:id/stop")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "stopRun",
    summary: "Stop a run; what already arrived is kept",
    status: HttpStatus.NO_CONTENT,
  })
  stop(@Param("id", { schema: idParam }) runId: string): Promise<void> {
    return this.conversations.stop(runId);
  }

  /** a dropped stream resumes from Last-Event-ID (ADR-0008) */
  @Sse("runs/:id/stream")
  @UseGuards(RunVisibleGuard)
  @ApiExcludeEndpoint()
  async stream(
    @Param("id", { schema: idParam }) runId: string,
    @Headers("last-event-id") lastEventId: string | undefined,
  ): Promise<Observable<MessageEvent>> {
    // the callbacks of the stream run outside the request context
    const userId = RequestContext.userId();
    const run = await this.conversations.run(runId);
    const text =
      run.status === "queued" || run.status === "running" ? "" : await this.lastAnswer(runId);
    // taken last, so nothing above can throw and leave the slot held
    const release = this.slots.acquire(userId);
    const ended = new Subject<void>();
    const events = new Observable<MessageEvent>((subscriber) => {
      const listener = this.redis.duplicate();
      const reader = this.redis.duplicate();
      let close: (() => Promise<void>) | undefined;
      let finished = false;
      const forward = (stored: StoredEvent): void => {
        subscriber.next({ id: stored.id, type: stored.event.type, data: stored.event });
        if (stored.event.type === "run.finished") {
          finished = true;
          subscriber.complete();
        }
      };
      const start = async (): Promise<void> => {
        close = await followRun(listener, reader, runId, lastEventId ?? "0", forward);
        // the buffer expires after an hour: a finished run with no buffered ending gets one built from the database
        if (!finished && run.status !== "queued" && run.status !== "running") {
          subscriber.next({
            type: "run.finished",
            data: {
              type: "run.finished",
              status: run.status,
              messageText: text,
              ...(run.errorCode && {
                error: {
                  code: run.errorCode,
                  ...(run.errorDetail && { detail: run.errorDetail }),
                },
              }),
            },
          });
          subscriber.complete();
        }
      };
      start().catch((error: unknown) => subscriber.error(error));
      return () => {
        void close?.();
        listener.disconnect();
        reader.disconnect();
      };
    }).pipe(finalize(() => ended.next()));
    // the ping keeps proxies from closing an idle stream
    const heartbeat = interval(15_000).pipe(
      takeUntil(ended),
      map((): MessageEvent => ({ type: "ping", data: {} })),
    );
    // ending a session closes its open streams at once
    return merge(events, heartbeat).pipe(
      takeUntil(this.revocations.of(RequestContext.current()?.sessionId, userId)),
      finalize(release),
    );
  }

  private async lastAnswer(runId: string): Promise<string> {
    const message = await this.prisma.message.findFirst({
      where: { runId, role: "assistant" },
      orderBy: { id: "desc" },
    });
    return message?.text ?? "";
  }
}
