import { createStrictEndpointGuard, type GuardOptions } from "@mosaic/ai";
import { type Database, PRISMA, SecretBox } from "@mosaic/core";
import { Extensions } from "@mosaic/extensions";
import { type DynamicModule, Injectable, Module, type OnApplicationShutdown } from "@nestjs/common";
import { EXTENSIONS_PUBLIC_URL } from "./extensions.tokens.ts";

export interface ExtensionsModuleOptions {
  dataDir: string;
  secretsKey: string;
  publicUrl: string;
  redisUrl: string;
  guard: GuardOptions;
}

/** Closes the connections to MCP servers, and their local processes, when the api stops */
@Injectable()
class ExtensionsCloser implements OnApplicationShutdown {
  constructor(private readonly extensions: Extensions) {}
  async onApplicationShutdown(): Promise<void> {
    await this.extensions.close();
  }
}

@Module({})
export class ExtensionsModule {
  static forRoot(options: ExtensionsModuleOptions): DynamicModule {
    return {
      module: ExtensionsModule,
      // a confirmed card of the agent runs its tool in the api
      global: true,
      providers: [
        {
          provide: Extensions,
          inject: [PRISMA],
          useFactory: (prisma: Database) => {
            // the setting for providers never reaches here: servers, skill sources and the registry are reached over the public network
            const guard = createStrictEndpointGuard(options.guard);
            const outward = createStrictEndpointGuard({ allowHttp: false });
            return new Extensions({
              prisma,
              secrets: new SecretBox(options.secretsKey),
              fetch: guard.guardedFetch,
              checkAddress: guard.checkEndpoint,
              outward: { fetch: outward.guardedFetch, checkAddress: outward.checkEndpoint },
              dataDir: options.dataDir,
              publicUrl: options.publicUrl,
              redisUrl: options.redisUrl,
            });
          },
        },
        { provide: EXTENSIONS_PUBLIC_URL, useValue: options.publicUrl },
        ExtensionsCloser,
      ],
      exports: [Extensions, EXTENSIONS_PUBLIC_URL],
    };
  }
}
