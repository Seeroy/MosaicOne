import { toLocale } from "@mosaic/i18n";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  isProblem,
  openingShares,
  PERSON_SHARES,
  RequestContext,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { UiNodeSchema } from "@mosaic/renderer";
import { dictionaryOf } from "@mosaic/sdk";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  type MessageEvent,
  Param,
  Post,
  Sse,
} from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import { finalize, interval, map, merge, Observable, takeUntil } from "rxjs";
import { z } from "zod";
import { SessionRevocations } from "../auth/session-revocations.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { DraftErrors } from "../drafts/drafts.errors.ts";
import { StreamSlots } from "../http/stream-slots.ts";
import { UiChangesHub } from "./ui-changes-hub.ts";

const slugParam = z.string().regex(/^[a-z][a-z0-9-]*$/);

const MessagesSchema = z
  .object({ locale: z.enum(["ru", "en"]), messages: z.record(z.string(), z.string()) })
  .meta({ id: "ModuleMessages" });

const ViewRequestSchema = z
  .object({ view: z.string().min(1), params: z.record(z.string(), z.json()).optional() })
  .meta({ id: "ModuleViewRequest" });

const ViewSchema = z.object({ node: z.record(z.string(), z.unknown()) }).meta({ id: "ModuleView" });

@TokenSection("modules")
@Controller("module-ui")
export class ModuleUiController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly hub: UiChangesHub,
    private readonly slots: StreamSlots,
    private readonly revocations: SessionRevocations,
  ) {}

  /** SSE with the slug of a module whose data may have changed */
  @Sse("changes")
  @ApiExcludeEndpoint()
  changes(): Observable<MessageEvent> {
    // the callbacks of the stream run outside the request context
    const userId = RequestContext.userId();
    const limited = RequestContext.current()?.tokenModules ?? [];
    const hidden = RequestContext.current()?.hiddenModules;
    const sessionId = RequestContext.current()?.sessionId;
    const release = this.slots.acquire(userId);
    const changes = new Observable<MessageEvent>((subscriber) => {
      let off: (() => void) | undefined;
      let closed = false;
      const start = async (): Promise<void> => {
        const unsubscribe = await this.hub.subscribe(userId, (slug) => {
          if (limited.length > 0 && !limited.includes(slug)) return;
          if (hidden?.has(slug)) return;
          subscriber.next({ type: "change", data: { slug } });
        });
        off = unsubscribe;
        if (closed) {
          unsubscribe();
          return;
        }
        // the first message tells the client that nothing published from here on is lost
        subscriber.next({ type: "ready", data: {} });
      };
      start().catch((error: unknown) => subscriber.error(error));
      return () => {
        closed = true;
        off?.();
      };
    });
    const heartbeat = interval(15_000).pipe(map((): MessageEvent => ({ type: "ping", data: {} })));
    return merge(changes, heartbeat).pipe(
      takeUntil(this.revocations.of(sessionId, userId)),
      finalize(release),
    );
  }

  @Get(":slug/messages")
  @Endpoint({
    operationId: "getModuleMessages",
    summary: "The strings of a module in the owner's language",
    response: MessagesSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  async messages(
    @Param("slug", { schema: slugParam }) slug: string,
  ): Promise<z.output<typeof MessagesSchema>> {
    await this.admitted(slug);
    this.moduleOf(slug);
    const locale = (await this.owner()).locale;
    const path = await this.modules.packageFile(slug, `locales/${locale}.json`);
    return { locale, messages: path === null ? {} : dictionaryOf(await Bun.file(path).json()) };
  }

  @Audit({ skip: true })
  @Post(":slug/views")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "renderModuleView",
    summary: "Draw a view of a module as a UI schema",
    status: HttpStatus.OK,
    response: ViewSchema,
    errors: [CommonErrors.NOT_FOUND, DraftErrors.MODULE_ACTION_FAILED],
  })
  async view(
    @Param("slug", { schema: slugParam }) slug: string,
    @Body({ schema: ViewRequestSchema }) body: z.output<typeof ViewRequestSchema>,
  ): Promise<z.output<typeof ViewSchema>> {
    await this.admitted(slug);
    // a module draws only its own views: the list is what its code registered
    if (!this.moduleOf(slug).views.some((view) => view.id === body.view))
      throw new AppError(CommonErrors.NOT_FOUND);
    try {
      const context = await this.owner();
      const view = await openingShares(PERSON_SHARES, () =>
        this.modules.renderView(body.view, body.params ?? {}, context),
      );
      return { node: { ...UiNodeSchema.parse(view.node) } };
    } catch (error: unknown) {
      if (isProblem(error)) throw error;
      throw new AppError(DraftErrors.MODULE_ACTION_FAILED, { cause: error });
    }
  }

  private admitted(slug: string): Promise<void> {
    return this.modules.admitted(RequestContext.userId(), slug);
  }

  private moduleOf(slug: string) {
    const module = RequestContext.seesModule(slug) ? this.modules.contribution(slug) : undefined;
    if (!module) throw new AppError(CommonErrors.NOT_FOUND);
    return module;
  }

  private async owner(): Promise<{ userId: string; locale: "ru" | "en"; timeZone: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
    });
    return {
      userId: user.id,
      locale: toLocale(user.language),
      timeZone: user.timezone,
    };
  }
}
