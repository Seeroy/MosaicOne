import { HttpStatus, type INestApplication } from "@nestjs/common";
import { ROUTE_ARGS_METADATA } from "@nestjs/common/constants.js";
import { RouteParamtypes } from "@nestjs/common/enums/route-paramtypes.enum.js";
import { ModulesContainer } from "@nestjs/core";
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from "@nestjs/swagger";
import type { z } from "zod";
import { CommonErrors, errorDefinition, registeredErrorCodes } from "../errors/error-catalog.ts";
import { ProblemDetailsSchema } from "../errors/problem-details.ts";
import { ENDPOINT_CONTRACT, type EndpointContract } from "./endpoint.decorator.ts";
import { SchemaComponents } from "./schema-components.ts";

type JsonSchema = Record<string, unknown>;

interface RouteArg {
  index: number;
  data?: unknown;
  schema?: z.ZodType;
}

interface ContractedRoute {
  contract: EndpointContract;
  args: Array<RouteArg & { type: RouteParamtypes }>;
  location: string;
}

interface Operation {
  operationId?: string;
  parameters?: unknown[];
  requestBody?: unknown;
  responses?: Record<string, unknown>;
  [key: string]: unknown;
}

const HTTP_METHODS = ["get", "put", "post", "delete", "patch", "head", "options"] as const;

export interface OpenApiInfo {
  title: string;
  version: string;
  description?: string;
}

function collectRoutes(app: INestApplication): Map<string, ContractedRoute> {
  const routes = new Map<string, ContractedRoute>();
  for (const module of app.get(ModulesContainer).values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype;
      if (typeof controller !== "function") continue;
      const prototype = controller.prototype as Record<string, unknown>;
      for (const method of Object.getOwnPropertyNames(prototype)) {
        const handler = prototype[method];
        if (method === "constructor" || typeof handler !== "function") continue;
        const contract = Reflect.getMetadata(ENDPOINT_CONTRACT, handler) as
          | EndpointContract
          | undefined;
        if (!contract) continue;
        const location = `${controller.name}.${method}`;
        const existing = routes.get(contract.operationId);
        if (existing && existing.location !== location) {
          throw new Error(
            `operationId ${contract.operationId} is used by ${existing.location} and ${location}`,
          );
        }
        const rawArgs = (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, method) ??
          {}) as Record<string, RouteArg>;
        const args = Object.entries(rawArgs).map(([key, arg]) => ({
          ...arg,
          type: Number(key.split(":")[0]) as RouteParamtypes,
        }));
        routes.set(contract.operationId, { contract, args, location });
      }
    }
  }
  return routes;
}

function objectToParameters(
  schema: JsonSchema,
  location: "query" | "path",
  where: string,
): unknown[] {
  if (
    schema["type"] !== "object" ||
    typeof schema["properties"] !== "object" ||
    schema["properties"] === null
  ) {
    throw new Error(`${where}: a ${location} schema without a name must be a z.object`);
  }
  const required = new Set(
    Array.isArray(schema["required"]) ? (schema["required"] as string[]) : [],
  );
  return Object.entries(schema["properties"] as Record<string, JsonSchema>).map(
    ([name, property]) => {
      const { description, ...rest } = property;
      return {
        name,
        in: location,
        required: location === "path" || required.has(name),
        ...(typeof description === "string" && { description }),
        schema: rest,
      };
    },
  );
}

function errorResponses(contract: EndpointContract, hasInput: boolean): Record<string, unknown> {
  const codes = new Set<string>(contract.errors ?? []);
  if (hasInput) codes.add(CommonErrors.VALIDATION_FAILED);
  codes.add(CommonErrors.INTERNAL);

  const byStatus = new Map<number, string[]>();
  for (const code of codes) {
    const { status } = errorDefinition(code as typeof CommonErrors.INTERNAL);
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  return Object.fromEntries(
    [...byStatus.entries()]
      .toSorted(([a], [b]) => a - b)
      .map(([status, statusCodes]) => [
        String(status),
        {
          description: statusCodes.toSorted().join(", "),
          "x-error-codes": statusCodes,
          content: {
            "application/problem+json": { schema: { $ref: "#/components/schemas/ProblemDetails" } },
          },
        },
      ]),
  );
}

/** a route without @Endpoint fails the build */
export function buildOpenApiDocument(app: INestApplication, info: OpenApiInfo): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setOpenAPIVersion("3.1.0")
    .setTitle(info.title)
    .setVersion(info.version);
  if (info.description) builder.setDescription(info.description);
  const document = SwaggerModule.createDocument(app, builder.build());
  const routes = collectRoutes(app);
  const components = new SchemaComponents();

  const operations: Array<{
    operation: Operation;
    route: ContractedRoute;
    method: string;
    path: string;
  }> = [];
  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of HTTP_METHODS) {
      const operation = (item as Record<string, Operation | undefined>)[method];
      if (!operation) continue;
      const route = operation.operationId ? routes.get(operation.operationId) : undefined;
      if (!route) throw new Error(`${method.toUpperCase()} ${path} has no @Endpoint contract`);
      operations.push({ operation, route, method, path });
    }
  }

  // responses first, input names depend on the output forms
  const problem = components.convert(ProblemDetailsSchema, "output");
  if (!("$ref" in problem)) throw new Error("ProblemDetails must be a named schema");
  const successBodies = operations.map(({ route }) =>
    route.contract.response ? components.convert(route.contract.response, "output") : undefined,
  );

  operations.forEach(({ operation, route, method, path }, index) => {
    const { contract, args, location } = route;
    const parameters: unknown[] = [];
    let requestBody: unknown;

    for (const arg of args) {
      if (![RouteParamtypes.BODY, RouteParamtypes.QUERY, RouteParamtypes.PARAM].includes(arg.type))
        continue;
      if (!arg.schema)
        throw new Error(`${location}: request argument #${arg.index} has no Zod schema`);
      const json = components.convert(arg.schema, "input");
      if (arg.type === RouteParamtypes.BODY) {
        if (arg.data !== undefined)
          throw new Error(`${location}: validate the whole body, not a single field`);
        if (!("$ref" in json)) throw new Error(`${location}: the body schema needs .meta({ id })`);
        requestBody = { required: true, content: { "application/json": { schema: json } } };
        continue;
      }
      const where = arg.type === RouteParamtypes.QUERY ? "query" : "path";
      if (typeof arg.data === "string") {
        parameters.push({ name: arg.data, in: where, required: where === "path", schema: json });
      } else {
        parameters.push(...objectToParameters(json, where, location));
      }
    }

    // path params read by guards, are not handler arguments but still belong to the contract
    const covered = new Set(parameters.map((parameter) => (parameter as { name: string }).name));
    for (const [, name] of path.matchAll(/\{(\w+)\}/g)) {
      if (name && !covered.has(name)) {
        parameters.unshift({ name, in: "path", required: true, schema: { type: "string" } });
      }
    }

    const status = contract.status ?? (method === "post" ? HttpStatus.CREATED : HttpStatus.OK);
    const body = successBodies[index];
    const bodyless = status === HttpStatus.NO_CONTENT || status === HttpStatus.FOUND;
    if (!body && !contract.binary && !bodyless) {
      throw new Error(
        `${location}: only 204, 302 and binary responses may omit the response schema`,
      );
    }
    if (body && !("$ref" in body))
      throw new Error(`${location}: the response schema needs .meta({ id })`);

    operation.parameters = parameters;
    if (requestBody) operation.requestBody = requestBody;
    else delete operation.requestBody;
    operation.responses = {
      [String(status)]: {
        description: contract.summary,
        ...(body && { content: { "application/json": { schema: body } } }),
        ...(status === HttpStatus.FOUND && {
          headers: { Location: { description: "Where to go", schema: { type: "string" } } },
        }),
        ...(contract.binary && {
          content: {
            [contract.binary.contentType]: { schema: { type: "string", format: "binary" } },
          },
        }),
      },
      ...errorResponses(contract, parameters.length > 0 || requestBody !== undefined),
    };
  });

  const schemas = components.schemas();
  const problemDetails = schemas["ProblemDetails"] as JsonSchema & {
    properties: Record<string, JsonSchema>;
  };
  // a module's own code is `mod.<slug>.<CODE>` and brings its words in `texts`
  problemDetails.properties["code"] = {
    anyOf: [
      { type: "string", enum: registeredErrorCodes() },
      { type: "string", pattern: "^mod\\.[a-z][a-z0-9-]*\\.[A-Z][A-Z0-9_]{1,63}$" },
    ],
  };

  document.components = { ...document.components, schemas };
  return document;
}
