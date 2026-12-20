import { toLocale } from "@mosaic/i18n";
import { AgentErrors } from "@mosaic/agent";
import { AiErrors } from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  openingShares,
  PERSON_SHARES,
  RequestContext,
  ShareErrors,
} from "@mosaic/core";
import {
  ModuleGrantErrors,
  ModuleManager,
  PermissionDenied,
  screensOf,
  slotsOf,
} from "@mosaic/module-runtime";
import { ManifestSchema, MODULE_ICONS } from "@mosaic/sdk";
import { All, Controller, Get, Header, Param, Req, Res, StreamableFile } from "@nestjs/common";
import { ApiExcludeEndpoint } from "@nestjs/swagger";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const SectionNavSchema = z
  .object({
    title: z.object({ ru: z.string(), en: z.string() }),
    icon: z.enum(MODULE_ICONS),
    order: z.number().int(),
    /** a key of `sections` in the counters of the module */
    counter: z.string().optional(),
  })
  .meta({ id: "ModuleSectionNav" });

const TourStepSchema = z
  .object({
    title: z.object({ ru: z.string(), en: z.string() }),
    text: z.object({ ru: z.string(), en: z.string() }),
    path: z.string(),
    /** the screen marks the element `data-tour="<slug>.<target>"` */
    target: z.string().optional(),
  })
  .meta({ id: "ModuleTourStep" });

const RegistryEntrySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.object({ ru: z.string(), en: z.string() }),
    version: z.string(),
    tile: z.object({ color: z.string(), icon: z.string() }),
    /** loaded with a dynamic import from the same origin; absent for modules without a frontend */
    bundleUrl: z.string().optional(),
    screens: z.array(
      z.union([
        z.object({ path: z.string(), component: z.string(), nav: SectionNavSchema.optional() }),
        z.object({ path: z.string(), view: z.string(), nav: SectionNavSchema.optional() }),
      ]),
    ),
    slots: z.array(
      z.union([
        z.object({ slot: z.string(), component: z.string(), order: z.number() }),
        z.object({ slot: z.string(), view: z.string(), order: z.number() }),
      ]),
    ),
    /** the step the module adds to the tour of the hub */
    tour: TourStepSchema.optional(),
    /** what the code of the module registered, as the core's registry holds it; empty while the module starts */
    views: z.array(
      z.object({
        id: z.string(),
        title: z.object({ ru: z.string(), en: z.string() }).nullable(),
        widget: z.object({ kind: z.string(), maxItems: z.number().int().nullable() }).nullable(),
      }),
    ),
    automations: z.array(
      z.object({
        key: z.string(),
        title: z.object({ ru: z.string(), en: z.string() }),
        cron: z.string().nullable(),
        usesAi: z.boolean(),
        defaultMode: z.enum(["on", "off"]),
      }),
    ),
    searchProviders: z.array(z.object({ id: z.string(), title: z.string() })),
    calendarLayers: z.array(
      z.object({
        id: z.string(),
        title: z.object({ ru: z.string(), en: z.string() }),
        movable: z.boolean(),
        resizable: z.boolean(),
        completable: z.boolean(),
        hatched: z.boolean(),
      }),
    ),
    entities: z.array(
      z.object({
        name: z.string(),
        title: z.object({ ru: z.string(), en: z.string() }),
        card: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: "ModuleRegistryEntry" });

const ModuleCountersSchema = z
  .object({
    counters: z.array(
      z.object({
        slug: z.string(),
        count: z.number().int(),
        /** the numbers of the sub-sections, by the name `nav.counter` gives */
        sections: z.record(z.string(), z.number().int()),
      }),
    ),
  })
  .meta({ id: "ModuleCounters" });

// an object, not a bare array: the response serializer applies the schema to every element of an array
export const ModuleRegistrySchema = z
  .object({ modules: z.array(RegistryEntrySchema) })
  .meta({ id: "ModuleRegistry" });

interface DispatchRequest {
  method: string;
  query: Record<string, unknown>;
  body?: unknown;
}

interface DispatchResponse {
  status(code: number): unknown;
  setHeader(name: string, value: string): unknown;
}

const CONTENT_TYPES: Record<string, string> = {
  js: "text/javascript; charset=utf-8",
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
};

/** What the hub may refuse a module with: a grant that is off, or a model call that did not happen */
const REFUSALS = [
  ...Object.values(ModuleGrantErrors),
  ...Object.values(AiErrors),
  AgentErrors.AI_BUDGET_SPENT,
  AgentErrors.AI_MODULE_LIMIT_SPENT,
  AgentErrors.AI_AUTOMATION_LIMIT_SPENT,
  AgentErrors.AI_MODULE_TOKENS_SPENT,
  ShareErrors.SHARE_READ_ONLY,
];

/** A route of a module that was refused answers with the code, so the screen can say what to do */
function explained(error: unknown): unknown {
  if (!(error instanceof PermissionDenied) || !error.refusal) return error;
  const { code, params } = error.refusal;
  const known = REFUSALS.find((candidate) => candidate === code);
  return known ? new AppError(known, { params, cause: error }) : error;
}

const asStrings = (query: Record<string, unknown>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(query).flatMap(([key, value]) =>
      typeof value === "string" ? [[key, value]] : [],
    ),
  );

@Controller()
export class ModulesController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  @TokenSection("modules")
  @Get("modules/registry")
  @Endpoint({
    operationId: "listModuleRegistry",
    summary: "Active modules with their frontend entry points",
    response: ModuleRegistrySchema,
  })
  async registry(): Promise<z.output<typeof ModuleRegistrySchema>> {
    const rows = await this.prisma.modulePackage.findMany({
      where: { status: "active" },
      orderBy: { slug: "asc" },
    });
    // a token limited to some modules learns nothing about the others
    const modules = rows
      .filter((row) => RequestContext.seesModule(row.slug))
      .map((row) => {
        const manifest = ManifestSchema.parse(row.manifest);
        const contributes = manifest.frontend?.contributes;
        // the manager's registry is the one place the screens and the core read contributions from
        const registered = this.modules.contribution(manifest.slug);
        return {
          id: manifest.id,
          slug: manifest.slug,
          name: manifest.name,
          version: manifest.version,
          tile: manifest.tile,
          ...(manifest.frontend?.entry !== undefined && {
            bundleUrl: `/api/m/${manifest.slug}/bundle.js?v=${manifest.version}-${row.sha256.slice(0, 8)}`,
          }),
          screens: registered?.screens ?? screensOf(contributes),
          slots: registered?.slots ?? slotsOf(contributes),
          ...(contributes?.tour && { tour: contributes.tour }),
          views: (registered?.views ?? []).map(({ id, title, widget }) => ({ id, title, widget })),
          automations: registered?.automations ?? [],
          searchProviders: registered?.searchProviders ?? [],
          calendarLayers: registered?.calendarLayers ?? [],
          entities: (registered?.entities ?? []).map(({ name, title, card }) => ({
            name,
            title,
            card,
          })),
        };
      });
    return { modules };
  }

  @TokenSection("modules")
  @Get("modules/counters")
  @Endpoint({
    operationId: "listModuleCounters",
    summary: "What waits for the owner in each module (overdue, unanswered), for the menu",
    response: ModuleCountersSchema,
  })
  async counters(): Promise<z.output<typeof ModuleCountersSchema>> {
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
    });
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: owner.timezone }).format(new Date());
    const found = await this.modules.counters({
      userId: owner.id,
      date,
      timeZone: owner.timezone,
    });
    return { counters: found.filter((item) => RequestContext.seesModule(item.slug)) };
  }

  /** Bundle, assets and the module's own routes; the module decides what exists below its slug */
  @TokenSection("modules")
  @All("m/:slug/*path")
  @ApiExcludeEndpoint()
  @Header("Cache-Control", "no-cache")
  async dispatch(
    @Param("slug") slug: string,
    @Param("path") segments: string[],
    @Req() request: DispatchRequest,
    @Res({ passthrough: true }) response: DispatchResponse,
  ): Promise<StreamableFile | unknown> {
    const path = `/${segments.join("/")}`;
    await this.modules.admitted(RequestContext.userId(), slug);
    if (request.method === "GET" && (path === "/bundle.js" || path.startsWith("/assets/"))) {
      const relative = path === "/bundle.js" ? await this.frontendEntry(slug) : path.slice(1);
      // an asset may only come from the assets folder, whatever the path climbs through
      const within = path === "/bundle.js" ? undefined : "assets";
      const file =
        relative === null ? null : await this.modules.packageFile(slug, relative, within);
      if (file === null) throw new AppError(CommonErrors.NOT_FOUND);
      // a file of a module opened on its own address has no scripts and no origin
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.setHeader("Content-Security-Policy", "sandbox");
      const extension = file.split(".").at(-1) ?? "";
      return new StreamableFile(await Bun.file(file).bytes(), {
        type: CONTENT_TYPES[extension] ?? "application/octet-stream",
      });
    }

    if (!this.modules.instance(slug)) throw new AppError(CommonErrors.NOT_FOUND);
    const owner = await this.prisma.user.findUniqueOrThrow({
      where: { id: RequestContext.userId() },
    });
    // a screen of the person may open what others shared with them; a token never does
    const reply = await openingShares(PERSON_SHARES, () =>
      this.modules.handleHttp(slug, {
        method: request.method,
        path,
        query: asStrings(request.query),
        body: request.body ?? null,
        userId: owner.id,
        locale: toLocale(owner.language),
        timeZone: owner.timezone,
      }),
    ).catch((error: unknown) => {
      throw explained(error);
    });
    if (reply === null) throw new AppError(CommonErrors.NOT_FOUND);
    if (reply.audit && reply.status < 400) {
      const { action, resourceId, resourceName } = reply.audit;
      // the slug is added here, so a module cannot write under a label of the core
      RequestContext.auditNote({
        action: `module.${slug}.${action}`,
        resourceId,
        ...(resourceName !== undefined && { resourceName: resourceName.slice(0, 200) }),
        once: true,
      });
    }
    response.status(reply.status);
    return reply.body;
  }

  private async frontendEntry(slug: string): Promise<string | null> {
    const row = await this.prisma.modulePackage.findUnique({ where: { slug } });
    return row ? (ManifestSchema.parse(row.manifest).frontend?.entry ?? null) : null;
  }
}
