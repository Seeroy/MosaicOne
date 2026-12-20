import { type Database, Endpoint, InjectPrisma, RequestContext } from "@mosaic/core";
import { JOB_TEMPLATE_KEYS, JobFieldsSchema, JobFormatSchema, jobTemplates } from "@mosaic/jobs";
import { Controller, Get } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const JobTemplateListSchema = z
  .object({
    templates: z.array(
      z.object({
        key: z.enum(JOB_TEMPLATE_KEYS),
        title: z.string(),
        instruction: z.string(),
        rrule: JobFieldsSchema.shape.rrule,
        time: z.string(),
        modelRole: z.enum(["chat", "fast"]),
        format: JobFormatSchema,
      }),
    ),
  })
  .meta({ id: "JobTemplateList" });

/** a job from a template is created the ordinary way */
@TokenSection("jobs")
@Controller("job-templates")
export class JobTemplatesController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  @Get()
  @Endpoint({
    operationId: "listJobTemplates",
    summary: "The ready jobs the hub offers, in the owner's language",
    response: JobTemplateListSchema,
  })
  async list(): Promise<z.output<typeof JobTemplateListSchema>> {
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
      select: { language: true },
    });
    return { templates: jobTemplates(owner.language) };
  }
}
