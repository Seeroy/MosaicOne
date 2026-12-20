import { SetMetadata } from "@nestjs/common";

export const STEP_UP = Symbol("STEP_UP");

/** dangerous route: with the second factor on it needs a fresh code even in an open session */
export const StepUp = (): MethodDecorator => SetMetadata(STEP_UP, true);
