import {
  type CanActivate,
  type INestApplication,
  StandardSchemaSerializerInterceptor,
} from "@nestjs/common";
import { HttpAdapterHost, Reflector } from "@nestjs/core";
import { requestContextMiddleware } from "../context/request-context.middleware.ts";
import { ProblemDetailsFilter } from "../errors/problem-details.filter.ts";
import { ContractValidationPipe } from "./contract-validation.pipe.ts";

/** Request context, access guards, Zod validation, response serialization and problem+json errors */
export function configureHttpApp(
  app: INestApplication,
  options: {
    guards?: readonly CanActivate[];
    /** told the catalog code of every error answer */
    onProblem?: (code: string) => void;
  } = {},
): void {
  app.use(requestContextMiddleware);
  app.useGlobalGuards(...(options.guards ?? []));
  app.useGlobalPipes(new ContractValidationPipe());
  app.useGlobalInterceptors(new StandardSchemaSerializerInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new ProblemDetailsFilter(app.get(HttpAdapterHost), options.onProblem));
}
