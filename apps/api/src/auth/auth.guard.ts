import {
  ADMIN_ONLY,
  AppError,
  CommonErrors,
  IS_PUBLIC,
  type RateGate,
  RequestContext,
  takeAccountRate,
} from "@mosaic/core";
import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AllowedOrigins } from "./allowed-origins.ts";
import { AuthErrors } from "./auth.errors.ts";
import { allows, TOKEN_ACCESS, type TokenAccess, TOKEN_SECTIONS } from "./token-scope.ts";
import { STEP_UP } from "../security/step-up.decorator.ts";
import type { SecurityService } from "../security/security.service.ts";
import type { AuthService } from "./auth.service.ts";
import type { Principal } from "./principal.ts";
import { readSessionCookie } from "./session-cookie.ts";

interface GuardedRequest {
  method: string;
  ip?: string | undefined;
  params?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const header = (request: GuardedRequest, name: string): string | undefined => {
  const value = request.headers[name];
  return typeof value === "string" ? value : undefined;
};

const denied = (): AppError => new AppError(AuthErrors.TOKEN_SCOPE_DENIED);

/** Every route needs a session unless it is marked @Public(); cookie writes must come from our own origin */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly security: SecurityService,
    private readonly allowedOrigins: Pick<AllowedOrigins, "has" | "address">,
    private readonly rates: RateGate,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request: GuardedRequest = context.switchToHttp().getRequest();
    const bearer = header(request, "authorization");
    const apiToken = bearer?.startsWith("Bearer mo_") ? bearer.slice(7).trim() : null;
    const cookie = apiToken === null ? readSessionCookie(header(request, "cookie")) : null;
    const principal =
      apiToken !== null
        ? await this.auth.authenticateToken(apiToken, request.ip ?? null)
        : cookie === null
          ? null
          : await this.auth.authenticate(cookie);
    if (!principal) throw new AppError(CommonErrors.UNAUTHENTICATED);
    // sessions and tokens of one account spend the same requests
    if (!principal.administrator) await takeAccountRate(this.rates, principal.userId, "api");
    if (principal.kind === "token") {
      // a right taken back ends the tokens made under it, they come back with the right
      if (!principal.administrator) await this.auth.requireRight(principal.userId, "apiTokens");
      this.checkScope(principal, request, context);
    }
    const adminOnly = this.reflector.getAllAndOverride<boolean | undefined>(ADMIN_ONLY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (adminOnly && !principal.administrator) throw new AppError(CommonErrors.ADMIN_REQUIRED);

    if (this.reflector.get<boolean | undefined>(STEP_UP, context.getHandler())) {
      // API tokens never open dangerous actions
      if (principal.kind === "token") throw new AppError(AuthErrors.TOKEN_SCOPE_DENIED);
      if (!(await this.security.isStepUpOpen(principal.userId, principal.sessionId)))
        throw new AppError(AuthErrors.STEP_UP_REQUIRED);
    }

    // SameSite=Lax already blocks cross-site POSTs, this is the second lock
    const origin = header(request, "origin");
    if (
      principal.kind === "session" &&
      !SAFE_METHODS.has(request.method) &&
      origin !== undefined &&
      !this.allowedOrigins.has(origin)
    ) {
      throw new AppError(AuthErrors.LOGIN_ORIGIN_REJECTED, {
        params: { address: this.allowedOrigins.address() ?? "PUBLIC_URL" },
      });
    }

    const store = RequestContext.current();
    if (store) {
      store.userId = principal.userId;
      store.administrator = principal.administrator;
      store.actor = { type: "user", id: principal.userId };
      if (principal.kind === "session") {
        store.sessionId = principal.sessionId;
        // the session knows how the owner came in, a request body is not asked
        if (principal.miniApp) store.channel = "miniapp";
      } else {
        store.actor = { type: "token", id: principal.tokenId };
        store.tokenId = principal.tokenId;
        store.tokenModules = principal.modules;
        store.tokenSections = TOKEN_SECTIONS.filter((section) =>
          allows(principal, section, "read"),
        );
        store.channel = principal.mcp ? "mcp" : "api";
      }
      // everything that lists modules for this request leaves out those hidden from the account
      await this.auth.hideModules();
    }
    return true;
  }

  /** denied unless the route names a section and the token holds the needed level */
  private checkScope(
    principal: Extract<Principal, { kind: "token" }>,
    request: GuardedRequest,
    context: ExecutionContext,
  ): void {
    const access = this.reflector.getAllAndOverride<TokenAccess | undefined>(TOKEN_ACCESS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (access?.kind !== "section") throw denied();
    const level = access.level ?? (SAFE_METHODS.has(request.method) ? "read" : "write");
    if (!allows(principal, access.section, level)) throw denied();
    const slug = request.params?.["slug"];
    if (slug !== undefined && principal.modules.length > 0 && !principal.modules.includes(slug))
      throw denied();
  }
}
