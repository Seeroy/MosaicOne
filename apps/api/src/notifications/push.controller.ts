import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
  SecretBox,
} from "@mosaic/core";
import { pushPublicKey, savePushSubscription } from "@mosaic/instance";
import {
  Body,
  Controller,
  Delete,
  type DynamicModule,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Module,
  Param,
  Post,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";

const PUSH_OPTIONS = Symbol("PUSH_OPTIONS");

export interface PushApiOptions {
  secretsKey: string;
  /** plain http push addresses, for development against a local stand-in */
  allowHttp: boolean;
}

const PushDeviceSchema = z
  .object({
    id: z.uuid(),
    /** the browser it was made in, as its session names itself */
    userAgent: z.string().nullable(),
    current: z.boolean(),
    createdAt: z.date(),
    lastSentAt: z.date().nullable(),
  })
  .meta({ id: "PushDevice" });

const PushStateSchema = z
  .object({
    /** the application server key a browser subscribes with */
    publicKey: z.string(),
    devices: z.array(PushDeviceSchema),
  })
  .meta({ id: "PushState" });

const PushSubscriptionSchema = z
  .object({
    endpoint: z.url().max(2000),
    keys: z.object({
      p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}=?$/),
      auth: z.string().regex(/^[A-Za-z0-9_-]{22}(==)?$/),
    }),
  })
  .meta({ id: "PushSubscription" });

const PushSavedSchema = z.object({ id: z.uuid() }).meta({ id: "PushSaved" });

const AUDIT = { category: "notifications", resourceType: "push_subscription" } as const;

/** The browsers that get critical notifications when Telegram cannot (spec 9.4); never for API tokens */
@SessionOnly()
@Controller("push")
class PushController {
  private readonly box: SecretBox;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(PUSH_OPTIONS) private readonly options: PushApiOptions,
  ) {
    this.box = new SecretBox(options.secretsKey);
  }

  @Get()
  @Endpoint({
    operationId: "getPushState",
    summary: "The key to subscribe with and the browsers that did",
    response: PushStateSchema,
  })
  async state(): Promise<z.output<typeof PushStateSchema>> {
    const current = RequestContext.current()?.sessionId;
    const rows = await this.prisma.pushSubscription.findMany({
      where: { session: { revokedAt: null, expiresAt: { gt: new Date() } } },
      orderBy: { createdAt: "desc" },
      include: { session: { select: { userAgent: true } } },
    });
    return {
      publicKey: await pushPublicKey(this.prisma, this.box),
      devices: rows.map((row) => ({
        id: row.id,
        userAgent: row.session.userAgent,
        current: row.sessionId === current,
        createdAt: row.createdAt,
        lastSentAt: row.lastSentAt,
      })),
    };
  }

  @Audit({ action: "notifications.push.subscribe", ...AUDIT })
  @Post("subscriptions")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "subscribePush",
    summary: "Send critical notifications to this browser",
    response: PushSavedSchema,
    status: HttpStatus.OK,
    errors: [CommonErrors.VALIDATION_FAILED],
  })
  async subscribe(
    @Body({ schema: PushSubscriptionSchema }) body: z.output<typeof PushSubscriptionSchema>,
  ): Promise<z.output<typeof PushSavedSchema>> {
    const sessionId = RequestContext.current()?.sessionId;
    if (!sessionId) throw new AppError(CommonErrors.UNAUTHENTICATED);
    const protocol = new URL(body.endpoint).protocol;
    if (protocol !== "https:" && !(this.options.allowHttp && protocol === "http:"))
      throw new AppError(CommonErrors.VALIDATION_FAILED, {
        errors: [{ path: "endpoint", message: "must be an https address" }],
      });
    const id = await savePushSubscription(this.prisma, this.box, {
      userId: RequestContext.userId(),
      sessionId,
      endpoint: body.endpoint,
      keys: body.keys,
    });
    return { id };
  }

  @Audit({ action: "notifications.push.remove", ...AUDIT })
  @Delete("subscriptions/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removePushSubscription",
    summary: "Stop sending to a browser",
    status: HttpStatus.NO_CONTENT,
    errors: [CommonErrors.NOT_FOUND],
  })
  async remove(@Param("id", { schema: z.uuid() }) id: string): Promise<void> {
    const removed = await this.prisma.pushSubscription.deleteMany({ where: { id } });
    if (removed.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
  }
}

@Module({})
export class PushModule {
  static forRoot(options: PushApiOptions): DynamicModule {
    return {
      module: PushModule,
      controllers: [PushController],
      providers: [{ provide: PUSH_OPTIONS, useValue: options }],
    };
  }
}
