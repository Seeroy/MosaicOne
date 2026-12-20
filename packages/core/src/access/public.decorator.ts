import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC = Symbol("IS_PUBLIC");

/** Opens a route to anyone: sign-in, probes. Every other route needs a session or a token */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC, true);
