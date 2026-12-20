import type { AskDeclarations, Intake, Manifest } from "@mosaic/sdk";
import type { ModuleContribution } from "./contributions.ts";
import type { ToolInfo } from "./instance.ts";
import { PermissionDenied } from "./permission-denied.ts";

export interface ModuleRecord {
  slug: string;
  tool: string;
  input: unknown;
  result: unknown;
  context: { userId: string; locale: string; timeZone: string };
}

export interface IntakeTarget {
  slug: string;
  moduleId: string;
  name: Manifest["name"];
  intake: Intake;
  tool: ToolInfo;
}

const fail = (slug: string, problem: string): never => {
  throw new Error(`${slug}: ${problem}`);
};

/** refuses at activation a tool that is not the module's or an offer without its dependency and permission */
export function checkAsks(
  manifest: Manifest,
  asks: AskDeclarations,
  tools: readonly ToolInfo[],
  /** the tools routes and entities say their records count as */
  countedAs: ReadonlyArray<string | null> = [],
): void {
  const { slug } = manifest;
  const write = (name: string): void => {
    const tool = tools.find((candidate) => candidate.name === name);
    if (!tool) fail(slug, `asks name the tool ${name} it does not register`);
    else if (tool.kind !== "write") fail(slug, `asks may only use write tools, not ${name}`);
  };
  for (const name of countedAs) if (name !== null) write(name);
  for (const intake of asks.intakes) write(intake.tool);
  for (const missing of asks.missing) {
    write(missing.after);
    write(missing.fill.tool);
  }
  for (const offer of asks.followUps) {
    write(offer.after);
    const [target, intake] = offer.offer.split("/");
    if (intake === undefined) {
      if (!asks.intakes.some((own) => own.id === target))
        fail(slug, `follow-up ${offer.id} offers an intake it does not register`);
      continue;
    }
    const known = { ...manifest.optionalDependencies, ...manifest.dependencies };
    if (target === undefined || !(target in known)) {
      throw new PermissionDenied(
        `${slug} offers ${offer.offer}: add the module to dependencies or optionalDependencies`,
      );
    }
    if (!manifest.permissions.modules.call.includes(offer.offer)) {
      throw new PermissionDenied(
        `${slug} offers ${offer.offer} without permissions.modules.call for it`,
      );
    }
  }
}

/** only while the module is active, another module's intake must be listed in its `exports` */
export function intakeTarget(
  contributions: ReadonlyMap<string, ModuleContribution>,
  toolInfo: (name: string) => ToolInfo | undefined,
  source: string,
  reference: string,
): IntakeTarget | null {
  const [first, second] = reference.split("/");
  const own = second === undefined;
  const module = own
    ? contributions.get(source)
    : [...contributions.values()].find((candidate) => candidate.id === first);
  const id = own ? first : second;
  const intake = module?.asks.intakes.find((candidate) => candidate.id === id);
  if (!module || !intake) return null;
  if (!own && !module.asks.offered.includes(intake.id)) return null;
  const tool = toolInfo(intake.tool);
  return tool ? { slug: module.slug, moduleId: module.id, name: module.name, intake, tool } : null;
}
