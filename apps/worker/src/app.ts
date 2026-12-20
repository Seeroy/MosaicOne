import "reflect-metadata";
import type { INestApplicationContext, LogLevel } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DbLogger, PRISMA } from "@mosaic/core";
import type { Database } from "@mosaic/core";
import type { WorkerEnv } from "./env.ts";
import { WorkerModule } from "./worker.module.ts";

export async function createWorkerApp(env: WorkerEnv): Promise<INestApplicationContext> {
  const logger = new DbLogger(
    "worker",
    env.NODE_ENV === "test" ? { logLevels: ["error", "warn"] satisfies LogLevel[] } : {},
  );
  const app = await NestFactory.createApplicationContext(WorkerModule.forRoot(env), { logger });
  logger.attach(app.get<Database>(PRISMA));
  app.enableShutdownHooks();
  return app;
}
