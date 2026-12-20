import "reflect-metadata";
import {
  configureHttpApp,
  DbLogger,
  PRISMA,
  REDIS,
  type Database,
  RateLimiter,
} from "@mosaic/core";
import { countHttpError } from "@mosaic/instance";
import { json, type NextFunction, type Request, type Response } from "express";
import type { Redis } from "ioredis";
import { type INestApplication, type LogLevel, RequestMethod } from "@nestjs/common";
import { NestFactory, Reflector } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.ts";
import { AllowedOrigins } from "./auth/allowed-origins.ts";
import { AuthGuard } from "./auth/auth.guard.ts";
import { AuthService } from "./auth/auth.service.ts";
import { SecurityService } from "./security/security.service.ts";
import type { ApiEnv } from "./env.ts";
import {
  DEFAULT_BODY_LIMIT,
  MODULE_BODY_LIMIT,
  MODULE_PATHS,
  UPLOAD_BODY_LIMIT,
  UPLOAD_PATHS,
} from "./http/body-limits.ts";
import { parseTrustedProxies, plainHttpWarning } from "./http/trust-proxy.ts";

export interface CreateApiAppOptions {
  /** no Postgres or Redis connections, used to emit openapi.json */
  preview?: boolean;
}

/** Does not listen, so tests can pick a random port */
export async function createApiApp(
  env: ApiEnv,
  options: CreateApiAppOptions = {},
): Promise<INestApplication> {
  const logger = new DbLogger(
    "api",
    env.NODE_ENV === "test" || options.preview
      ? { logLevels: ["error", "warn"] satisfies LogLevel[] }
      : {},
  );
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(env), {
    logger,
    preview: options.preview ?? false,
  });
  // a preview has no database, nothing is stored
  if (!options.preview) logger.attach(app.get<Database>(PRISMA));
  // a parser that has read a body is skipped by the next one, so the routes with big bodies go first
  const bigBody = json({ limit: UPLOAD_BODY_LIMIT });
  const moduleBody = json({ limit: MODULE_BODY_LIMIT });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (UPLOAD_PATHS.some((path) => path.test(request.path))) bigBody(request, response, next);
    else if (MODULE_PATHS.some((path) => path.test(request.path)))
      moduleBody(request, response, next);
    else next();
  });
  app.useBodyParser("json", { limit: DEFAULT_BODY_LIMIT });
  app.disable("x-powered-by");
  // client IPs come from X-Forwarded-For, trusted only as far as the operator says (TRUSTED_PROXIES)
  app.set("trust proxy", parseTrustedProxies(env.TRUSTED_PROXIES));
  const plain = plainHttpWarning(env);
  if (plain) logger.warn(plain);
  // probes stay outside /api for Caddy and Docker
  app.setGlobalPrefix("api", {
    exclude: [
      { path: "healthz", method: RequestMethod.GET },
      { path: "readyz", method: RequestMethod.GET },
    ],
  });
  const origins = app.get(AllowedOrigins);
  origins.allowPublic(new URL(env.PUBLIC_URL).origin);
  const guard = new AuthGuard(
    app.get(Reflector),
    app.get(AuthService),
    app.get(SecurityService),
    origins,
    { prisma: app.get<Database>(PRISMA), limiter: app.get(RateLimiter) },
  );
  if (options.preview) {
    configureHttpApp(app, { guards: [guard] });
    return app;
  }
  const prisma = app.get<Database>(PRISMA);
  const redis = app.get<Redis>(REDIS);
  configureHttpApp(app, {
    guards: [guard],
    onProblem: (code) => {
      // statistics never get in the way of an answer
      void countHttpError(prisma, redis, code, process.env).catch(() => undefined);
    },
  });
  app.enableShutdownHooks();
  return app;
}
