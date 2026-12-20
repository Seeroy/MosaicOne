import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { type Observable, tap } from "rxjs";
import { ADMIN_ONLY } from "../access/admin-only.decorator.ts";
import { RequestContext, runAsSystem } from "../context/request-context.ts";
import { InjectPrisma } from "../db/db.module.ts";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import {
  type AuditChange,
  type AuditNote,
  recordAdminAudit,
  recordAudit,
  recordAuditOnce,
} from "./audit.ts";

export interface AuditOptions {
  /** a stable label such as "ai.provider.create"; without one the route itself is the label */
  action?: string;
  category?: string;
  resourceType?: string;
  /** a route that must not be logged, e.g. one that only reads */
  skip?: boolean;
}

const AUDIT = Symbol("AUDIT");

/** every non-GET route is logged anyway, this only gives it a better name */
export const Audit = (options: AuditOptions): MethodDecorator => SetMetadata(AUDIT, options);

const WRITING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

interface HttpRequest {
  method: string;
  route?: { path?: string };
  params?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

const MODULE_ROUTE = /^\/?(?:api\/)?m\/:slug/;

/** the body is never stored, it may hold a key (spec 11.3) */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") return next.handle();
    const request = context.switchToHttp().getRequest<HttpRequest>();
    const options = this.reflector.get<AuditOptions | undefined>(AUDIT, context.getHandler());
    if (!WRITING.has(request.method) || options?.skip) return next.handle();

    const adminOnly =
      this.reflector.getAllAndOverride<boolean | undefined>(ADMIN_ONLY, [
        context.getHandler(),
        context.getClass(),
      ]) === true;
    // taken now: rxjs callbacks may run outside the store of this request
    const store = RequestContext.current();
    const write = (result: "success" | "failed", error?: unknown): void => {
      if (!store?.userId) return;
      const path = (request.route?.path ?? "").replace(/^\/api(?=\/)/, "");
      const slug = MODULE_ROUTE.test(path) ? request.params?.["slug"] : undefined;
      const note: AuditNote = store.audit ?? {};
      if (note.nothing && result === "success") return;
      const category =
        options?.category ??
        (slug
          ? "module"
          : (path.split("/").find((part) => part !== "" && part !== "api") ?? "api"));
      const userAgent = request.headers["user-agent"];
      const record = note.once && result === "success" ? recordAuditOnce : recordAudit;
      const action = note.action ?? options?.action ?? `${request.method} ${path}`;
      if (adminOnly) {
        void this.recordAdministrator(store.userId, action, category, result, note, error, {
          resourceType: options?.resourceType ?? category,
          resourceId: note.resourceId ?? request.params?.["id"],
        });
      }
      void record(this.prisma, {
        userId: store.userId,
        action,
        category,
        source: slug ? "module" : (store.channel ?? "web"),
        actor: store.actor?.type === "system" ? "system" : "owner",
        moduleId: note.moduleId ?? slug,
        resourceType: options?.resourceType ?? category,
        resourceId: note.resourceId ?? request.params?.["id"],
        resourceName: note.resourceName,
        changes: note.changes,
        details: note.details,
        result,
        error: error === undefined ? undefined : errorCode(error),
        ip: store.ip,
        userAgent: typeof userAgent === "string" ? userAgent : undefined,
        sessionId: store.sessionId,
        tokenId: store.tokenId,
      });
    };

    return next.handle().pipe(
      tap({
        next: () => write("success"),
        error: (error: unknown) => write("failed", error),
      }),
    );
  }

  /** The trail of the administrator, and a line in the journal of the account the step was about */
  private async recordAdministrator(
    adminId: string,
    action: string,
    category: string,
    result: "success" | "failed",
    note: AuditNote,
    error: unknown,
    resource: { resourceType: string; resourceId: string | undefined },
  ): Promise<void> {
    const admin = await runAsSystem(() =>
      this.prisma.user.findUnique({ where: { id: adminId }, select: { displayName: true } }),
    ).catch(() => null);
    await recordAdminAudit(this.prisma, {
      adminId,
      adminName: admin?.displayName ?? null,
      action,
      category,
      targetUserId: note.target?.userId,
      targetName: note.target?.name,
      resourceType: resource.resourceType,
      resourceId: note.resourceId ?? resource.resourceId,
      resourceName: note.resourceName,
      changes: note.changes,
      result,
      error: error === undefined ? undefined : errorCode(error),
    });
    // the account sees what was done to it and when, not who it was or any detail beyond the change
    if (note.target && note.target.userId !== adminId && result === "success") {
      await recordAudit(this.prisma, {
        userId: note.target.userId,
        // apart from the administrator's own entry of the same step
        action: `administrator.${action}`,
        category: "account",
        source: "system",
        actor: "administrator",
        resourceType: "account",
        changes: (note.changes ?? []).map(plainChange),
        result,
      });
    }
  }
}

const isPlain = (value: unknown): boolean =>
  typeof value === "number" || typeof value === "boolean" || typeof value === "string";

/** A nested value (a list of the administrator's connections, say) leaves only as the name of the field */
function plainChange(change: AuditChange): AuditChange {
  return {
    field: change.field,
    ...(change.secret && { secret: true }),
    ...(isPlain(change.from) && { from: change.from }),
    ...(isPlain(change.to) && { to: change.to }),
  };
}

/** The catalogue code, not the raw message: the raw text of an upstream error may carry a secret */
function errorCode(error: unknown): string {
  return error instanceof AppError ? error.code : "UNEXPECTED";
}
