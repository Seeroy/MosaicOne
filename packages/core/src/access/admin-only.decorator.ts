import { SetMetadata } from "@nestjs/common";

export const ADMIN_ONLY = Symbol("ADMIN_ONLY");

/** The route looks after the installation: only the administrator reaches it (ADR-0074) */
export const AdminOnly = (): MethodDecorator & ClassDecorator => SetMetadata(ADMIN_ONLY, true);
