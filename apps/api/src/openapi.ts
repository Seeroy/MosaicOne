import { buildOpenApiDocument } from "@mosaic/core";
import type { INestApplication } from "@nestjs/common";
import type { OpenAPIObject } from "@nestjs/swagger";

export const buildApiDocument = (app: INestApplication): OpenAPIObject =>
  buildOpenApiDocument(app, {
    title: "MosaicOne API",
    version: "1",
    description: "API of a MosaicOne instance. Errors use application/problem+json (RFC 9457).",
  });
