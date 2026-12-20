import { createRecordLinks, type RecordLinks } from "@mosaic/agent";
import { Audit, type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { currentToolContext } from "../auth/tool-context.ts";
import { idParam } from "../http/params.ts";
import { foundView, kindView, linkedView } from "./link-views.ts";
import {
  CandidatesQuerySchema,
  CreatedLinkSchema,
  CreateLinkBodySchema,
  LinkCandidatesSchema,
  RecordLinksSchema,
  RecordQuerySchema,
} from "./links.schemas.ts";

const label = (action: string): MethodDecorator =>
  Audit({ action: `link.${action}`, category: "links", resourceType: "link" });

/** links between records of any modules (ADR-0070) */
@TokenSection("modules")
@Controller("links")
export class LinksController {
  private readonly links: RecordLinks;

  constructor(
    modules: ModuleManager,
    @InjectPrisma() private readonly prisma: Database,
  ) {
    // a module that is off has no slug to check, so a token limited to some modules does not see its links
    this.links = createRecordLinks(prisma, modules, (kind) =>
      RequestContext.seesModule(kind?.slug ?? ""),
    );
  }

  @Get()
  @Endpoint({
    operationId: "listRecordLinks",
    summary: "What is linked to a record",
    response: RecordLinksSchema,
  })
  async list(
    @Query({ schema: RecordQuerySchema }) query: z.output<typeof RecordQuerySchema>,
  ): Promise<z.output<typeof RecordLinksSchema>> {
    const items = await this.links.related(query, await currentToolContext(this.prisma));
    return { items: items.map(linkedView) };
  }

  @Get("candidates")
  @Endpoint({
    operationId: "findLinkCandidates",
    summary: "Records that may still be linked to a record, by words or the newest ones",
    response: LinkCandidatesSchema,
  })
  async candidates(
    @Query({ schema: CandidatesQuerySchema }) {
      type,
      id,
      ...request
    }: z.output<typeof CandidatesQuerySchema>,
  ): Promise<z.output<typeof LinkCandidatesSchema>> {
    const found = await this.links.candidates(
      { type, id },
      request,
      await currentToolContext(this.prisma),
    );
    return {
      groups: found.groups.map((group) => ({
        kind: kindView(group.kind),
        records: group.records.map(foundView),
      })),
      failed: found.failed.map(kindView),
    };
  }

  @label("create")
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Endpoint({
    operationId: "createRecordLink",
    summary: "Link two records; linking them again returns the same link",
    status: HttpStatus.CREATED,
    response: CreatedLinkSchema,
  })
  async create(
    @Body({ schema: CreateLinkBodySchema }) body: z.output<typeof CreateLinkBodySchema>,
  ): Promise<z.output<typeof CreatedLinkSchema>> {
    const added = await this.links.add(body.from, body.to, await currentToolContext(this.prisma));
    RequestContext.auditNote({
      resourceId: added.linkId,
      resourceName: `${added.from.record.title} + ${added.to.record.title}`,
    });
    return { linkId: added.linkId, created: added.created };
  }

  @label("delete")
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteRecordLink",
    summary: "Remove a link; both records stay",
    status: HttpStatus.NO_CONTENT,
  })
  async remove(@Param("id", { schema: idParam }) linkId: string): Promise<void> {
    const [one, other] = await this.links.remove(linkId);
    RequestContext.auditNote({
      resourceId: linkId,
      resourceName: `${one.type} ${one.id} - ${other.type} ${other.id}`,
    });
  }
}
