import { type ArgumentMetadata, StandardSchemaValidationPipe } from "@nestjs/common";
import { AppError } from "../errors/app-error.ts";
import { validationError } from "../errors/validation-error.ts";

/** Prefixes issue paths with the parameter name, so `@Param("id")` errors point at `id` */
export class ContractValidationPipe extends StandardSchemaValidationPipe {
  constructor() {
    super({ exceptionFactory: validationError });
  }

  override async transform<T>(value: T, metadata: ArgumentMetadata): Promise<T> {
    try {
      return await super.transform(value, metadata);
    } catch (error) {
      const field = metadata.data;
      if (!(error instanceof AppError) || typeof field !== "string" || !error.errors) throw error;
      throw new AppError(error.code, {
        errors: error.errors.map((issue) => ({
          ...issue,
          path: issue.path ? `${field}.${issue.path}` : field,
        })),
      });
    }
  }
}
