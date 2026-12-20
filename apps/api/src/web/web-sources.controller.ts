import type { EndpointGuard } from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  isUniqueViolation,
  RequestContext,
  requireRight,
} from "@mosaic/core";
import { BUILTIN_SOURCES } from "@mosaic/web-layer";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { z } from "zod";
import { WEB_GUARD } from "./web.tokens.ts";
import { WebErrors } from "./web.errors.ts";
import {
  CreateWebSourceBodySchema,
  UpdateWebSourceBodySchema,
  WebSourceListSchema,
  WebSourceViewSchema,
} from "./web-sources.schemas.ts";
import { TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";

const view = (row: {
  id: string;
  slug: string;
  title: string;
  url: string;
  enabled: boolean;
  createdAt: Date;
}): z.output<typeof WebSourceViewSchema> => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  url: row.url,
  enabled: row.enabled,
  createdAt: row.createdAt,
});

@TokenSection("settings")
@Controller("web/sources")
export class WebSourcesController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(WEB_GUARD) private readonly guard: EndpointGuard,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listWebSources",
    summary: "The built-in sources of web search and the owner's own feeds",
    response: WebSourceListSchema,
  })
  async list(): Promise<z.output<typeof WebSourceListSchema>> {
    const rows = await this.prisma.webSource.findMany({ orderBy: { createdAt: "asc" } });
    return {
      builtin: BUILTIN_SOURCES.map(({ id: sourceId, label }) => ({ id: sourceId, label })),
      custom: rows.map(view),
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Endpoint({
    operationId: "createWebSource",
    summary: "Add an RSS or Atom feed the agent can read by name",
    status: HttpStatus.CREATED,
    response: WebSourceViewSchema,
    errors: [WebErrors.WEB_SOURCE_NAME_TAKEN, WebErrors.WEB_SOURCE_URL_REJECTED],
  })
  async create(
    @Body({ schema: CreateWebSourceBodySchema }) body: z.output<typeof CreateWebSourceBodySchema>,
  ): Promise<z.output<typeof WebSourceViewSchema>> {
    await this.allowed();
    await this.checkAddress(body.url);
    try {
      return view(
        await this.prisma.webSource.create({
          data: {
            userId: RequestContext.userId(),
            slug: body.slug,
            title: body.title,
            url: body.url,
          },
        }),
      );
    } catch (error: unknown) {
      if (isUniqueViolation(error)) throw new AppError(WebErrors.WEB_SOURCE_NAME_TAKEN);
      throw error;
    }
  }

  @Patch(":id")
  @Endpoint({
    operationId: "updateWebSource",
    summary: "Rename, re-address, switch off or on an own feed",
    response: WebSourceViewSchema,
    errors: [WebErrors.WEB_SOURCE_URL_REJECTED],
  })
  async update(
    @Param("id", { schema: idParam }) sourceId: string,
    @Body({ schema: UpdateWebSourceBodySchema }) body: z.output<typeof UpdateWebSourceBodySchema>,
  ): Promise<z.output<typeof WebSourceViewSchema>> {
    await this.allowed();
    if (body.url !== undefined) await this.checkAddress(body.url);
    const result = await this.prisma.webSource.updateMany({
      where: { id: sourceId },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.url !== undefined && { url: body.url }),
        ...(body.enabled !== undefined && { enabled: body.enabled }),
      },
    });
    // the user scope makes someone else's id look like no id at all
    if (result.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
    const row = await this.prisma.webSource.findUnique({ where: { id: sourceId } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return view(row);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteWebSource",
    summary: "Remove an own feed",
    status: HttpStatus.NO_CONTENT,
  })
  async remove(@Param("id", { schema: idParam }) sourceId: string): Promise<void> {
    const result = await this.prisma.webSource.deleteMany({ where: { id: sourceId } });
    if (result.count === 0) throw new AppError(CommonErrors.NOT_FOUND);
  }

  private allowed(): Promise<void> {
    return requireRight(this.prisma, RequestContext.userId(), "webSearch");
  }

  /** The same guard as for provider addresses: a feed on the internal network is refused before it is stored */
  private async checkAddress(url: string): Promise<void> {
    const checked = await this.guard.checkEndpoint(url);
    if (!checked.ok)
      throw new AppError(WebErrors.WEB_SOURCE_URL_REJECTED, { detail: checked.error });
  }
}
