import {
  type DynamicModule,
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { createScopedClient, type Database } from "./user-scope.ts";

export const PRISMA = Symbol("PRISMA");

export const InjectPrisma = (): ParameterDecorator => Inject(PRISMA);

@Global()
@Module({})
export class DbModule implements OnApplicationShutdown {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  static forRoot(databaseUrl: string): DynamicModule {
    return {
      module: DbModule,
      providers: [{ provide: PRISMA, useFactory: () => createScopedClient(databaseUrl) }],
      exports: [PRISMA],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
