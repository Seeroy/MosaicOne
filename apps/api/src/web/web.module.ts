import { createStrictEndpointGuard, type GuardOptions } from "@mosaic/ai";
import { type DynamicModule, Module } from "@nestjs/common";
import { WebSourcesController } from "./web-sources.controller.ts";
import { WEB_GUARD } from "./web.tokens.ts";

@Module({})
export class WebModule {
  static forRoot(options: { guard: GuardOptions }): DynamicModule {
    return {
      module: WebModule,
      controllers: [WebSourcesController],
      providers: [
        { provide: WEB_GUARD, useFactory: () => createStrictEndpointGuard(options.guard) },
      ],
    };
  }
}
