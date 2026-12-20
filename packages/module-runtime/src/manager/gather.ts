import type {
  BriefRequest,
  BriefSection,
  CounterRequest,
  DataExport,
  DataExportRequest,
  Expectation,
  ExpectationRequest,
} from "@mosaic/sdk";
import type { ModuleCounts } from "../ctx/outcome-shapes.ts";
import { NotifyActionSchema } from "../gateway/notify.ts";
import type { CalendarLayerInfo, ModuleInstance } from "../instance.ts";

type Instances = ReadonlyMap<string, ModuleInstance>;

const bySlug = (instances: Instances): Array<[string, ModuleInstance]> =>
  [...instances].toSorted(([a], [b]) => a.localeCompare(b));

export type ModuleExport = { slug: string } & ({ result: DataExport } | { error: string });

/** What the active modules expect of a day, in slug order; a module that fails expects nothing */
export async function gatherExpectations(
  instances: Instances,
  request: ExpectationRequest,
): Promise<Array<Expectation & { slug: string }>> {
  const found = await Promise.all(
    bySlug(instances).map(async ([slug, instance]) => {
      try {
        return (await instance.expectations(request)).map((item) => ({ ...item, slug }));
      } catch {
        return [];
      }
    }),
  );
  return found.flat();
}

/** A block of a brief keeps only buttons the module may offer: well-formed ones that run its own tools */
function ownButtons(slug: string, { title, lines, actions }: BriefSection): BriefSection {
  const own = (actions ?? []).filter(
    (action) =>
      NotifyActionSchema.safeParse(action).success &&
      (!("tool" in action) || action.tool.startsWith(`${slug}.`)),
  );
  return { title, lines, ...(own.length > 0 && { actions: own }) };
}

/** The brief blocks of every active module, in slug order; a module that fails adds nothing */
export async function gatherBrief(
  instances: Instances,
  request: BriefRequest,
): Promise<Array<BriefSection & { slug: string }>> {
  const blocks: Array<BriefSection & { slug: string }> = [];
  for (const [slug, instance] of bySlug(instances)) {
    try {
      for (const section of await instance.brief(request))
        blocks.push({ ...ownButtons(slug, section), slug });
    } catch {
      // already logged by the module's runtime; the others still count
    }
  }
  return blocks;
}

/** The hot counts of the active modules that have something waiting; a module that fails counts nothing */
export async function gatherCounters(
  instances: Instances,
  request: CounterRequest,
): Promise<Array<{ slug: string; count: number; sections: ModuleCounts["sections"] }>> {
  const found = await Promise.all(
    [...instances].map(async ([slug, instance]) => {
      const { total, sections } = await instance
        .counter(request)
        .catch((): ModuleCounts => ({ total: 0, sections: {} }));
      return { slug, count: total, sections };
    }),
  );
  return found
    .filter((item) => item.count > 0 || Object.keys(item.sections).length > 0)
    .toSorted((a, b) => a.slug.localeCompare(b.slug));
}

/** a failing module is named with the reason, or an incomplete export would pass for complete */
export async function gatherExports(
  instances: Instances,
  request: DataExportRequest,
): Promise<ModuleExport[]> {
  const found: ModuleExport[] = [];
  for (const [slug, instance] of bySlug(instances)) {
    try {
      const result = await instance.collectExport(request);
      if (result) found.push({ slug, result });
    } catch (error: unknown) {
      found.push({ slug, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return found;
}

export async function gatherCalendarLayers(
  instances: Instances,
): Promise<Array<CalendarLayerInfo & { slug: string; key: string }>> {
  const found: Array<CalendarLayerInfo & { slug: string; key: string }> = [];
  for (const [slug, instance] of bySlug(instances)) {
    for (const layer of await instance.calendarLayers())
      found.push({ ...layer, slug, key: `${slug}.${layer.id}` });
  }
  return found;
}
