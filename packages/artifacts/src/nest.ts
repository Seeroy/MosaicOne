import { type Database, PRISMA } from "@mosaic/core";
import {
  type DynamicModule,
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { describeStorageError, S3ArtifactStorage } from "./s3-storage.ts";
import { ArtifactService } from "./service.ts";
import { FontLibrary } from "./fonts.ts";
import type { ArtifactStorage } from "./storage.ts";

export interface ArtifactsModuleOptions {
  storage: ArtifactStorage;
  quotaBytes: number;
}

/** for files that are not artifacts, like the archive of the data export */
export const ARTIFACT_STORAGE = Symbol("ARTIFACT_STORAGE");

/** the hub runs without the store, so this never stops the process */
@Injectable()
class StorageCheck implements OnApplicationBootstrap {
  private readonly logger = new Logger("Artifacts");

  constructor(@Inject(ARTIFACT_STORAGE) private readonly storage: ArtifactStorage) {}

  onApplicationBootstrap(): void {
    const { storage } = this;
    if (!(storage instanceof S3ArtifactStorage)) return;
    void storage.verify().then(
      () => this.logger.log(`artifact storage ${storage.location} is ready`),
      (error: unknown) =>
        this.logger.error(
          `artifact storage ${storage.location} is not usable, check S3_ENDPOINT, S3_BUCKET and the keys. ` +
            describeStorageError(error),
        ),
    );
  }
}

/** One `ArtifactService` for the process, shared by the controllers, the agent and the module runtime */
@Global()
@Module({})
export class ArtifactsModule {
  static forRoot(options: ArtifactsModuleOptions): DynamicModule {
    return {
      module: ArtifactsModule,
      providers: [
        { provide: ARTIFACT_STORAGE, useValue: options.storage },
        StorageCheck,
        // the fonts of the themes live in the same storage; the api serves them, the agent picks them
        { provide: FontLibrary, useValue: new FontLibrary(options.storage) },
        {
          provide: ArtifactService,
          inject: [PRISMA],
          useFactory: (prisma: Database) => new ArtifactService({ ...options, prisma }),
        },
      ],
      exports: [ArtifactService, ARTIFACT_STORAGE, FontLibrary],
    };
  }
}
