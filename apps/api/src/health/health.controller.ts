import { type Database, InjectPrisma, InjectRedis, Public } from "@mosaic/core";
import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Redis } from "ioredis";

// probes are infrastructure, not public API
@ApiExcludeController()
@Public()
@Controller()
export class HealthController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  @Get("healthz")
  live(): { status: "ok" } {
    return { status: "ok" };
  }

  @Get("readyz")
  async ready(): Promise<{ status: "ok" }> {
    try {
      await Promise.all([this.prisma.$queryRaw`SELECT 1`, this.redis.ping()]);
      return { status: "ok" };
    } catch (error: unknown) {
      throw new ServiceUnavailableException("Dependencies are not ready", { cause: error });
    }
  }
}
