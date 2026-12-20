import { type Database, PRISMA } from "@mosaic/core";
import {
  createUpdates,
  HubReleases,
  ModuleCatalog,
  type Updates,
  type UpdatesEnv,
} from "@mosaic/instance";
import { type DynamicModule, Logger, Module } from "@nestjs/common";
import { AboutController } from "./about.controller.ts";
import { CatalogController } from "./catalog.controller.ts";
import { UpdatesController } from "./updates.controller.ts";

const UPDATES = Symbol("UPDATES");

/** Newer versions of the hub and of its packages */
@Module({})
export class UpdatesModule {
  static forRoot(env: UpdatesEnv): DynamicModule {
    const logger = new Logger("Updates");
    return {
      module: UpdatesModule,
      controllers: [AboutController, CatalogController, UpdatesController],
      providers: [
        {
          provide: UPDATES,
          inject: [PRISMA],
          useFactory: (prisma: Database) =>
            createUpdates(prisma, env, (message) => logger.warn(message)),
        },
        {
          provide: ModuleCatalog,
          inject: [UPDATES],
          useFactory: ({ catalog }: Updates) => catalog,
        },
        {
          provide: HubReleases,
          inject: [UPDATES],
          useFactory: ({ releases }: Updates) => releases,
        },
      ],
    };
  }
}
