import type { z } from "zod";
import type { GatewayServices } from "../gateway-services.ts";
import type { ModuleGrants } from "../grants.ts";

export interface GatewayContext {
  grants: ModuleGrants;
  services: GatewayServices;
}

export type Handler = (gateway: GatewayContext, raw: unknown) => Promise<unknown>;

/** Validates the parameters first: the host is another process, so nothing about its shape is taken on trust */
export const method =
  <Schema extends z.ZodType>(
    schema: Schema,
    run: (gateway: GatewayContext, params: z.output<Schema>) => Promise<unknown> | unknown,
  ): Handler =>
  async (gateway, raw) =>
    run(gateway, schema.parse(raw));
