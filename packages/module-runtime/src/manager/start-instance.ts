import { join } from "node:path";
import type { Manifest } from "@mosaic/sdk";
import { CoreGateway } from "../capabilities.ts";
import type { ModuleCaller } from "../gateway-services.ts";
import { grantsOf, type ModuleGrants } from "../grants.ts";
import { HostInstance } from "../host/host-instance.ts";
import { activateInProcess } from "../in-process.ts";
import type { ModuleInstance } from "../instance.ts";
import { moduleDatabaseUrl } from "../module-db.ts";
import { readOwnerGrants } from "../owner-grants.ts";
import { packageDir } from "../paths.ts";
import type { ManagerOptions } from "./options.ts";

/** The stored record of an installed package, as far as starting it goes */
export interface InstalledPackage {
  slug: string;
  sha256: string;
  trust: string;
  manifest: unknown;
}

/** built from the stored manifest, both kinds of module reach the core through it */
function gatewayOf(
  options: ManagerOptions,
  modules: ModuleCaller,
  grants: ModuleGrants,
  isolated: boolean,
): CoreGateway | undefined {
  if (!options.core) return undefined;
  return new CoreGateway(grants, {
    ...options.core,
    schedules: options.schedules,
    modules,
    ai: options.ai,
    attachments: options.attachments,
    insideHub: !isolated,
    // a module of the core has its own `ctx.artifacts`; over RPC only an isolated one asks, and needs the grant
    ...(isolated && {
      artifacts: options.artifactLibrary,
      ownerGrants: readOwnerGrants(options.prisma),
    }),
  });
}

/** Runs the package where its trust tier puts it: in this process or in a host of its own */
export async function startInstance(
  options: ManagerOptions,
  modules: ModuleCaller,
  row: InstalledPackage,
  manifest: Manifest,
): Promise<{ instance: ModuleInstance; grants: ModuleGrants; dir: string }> {
  const { slug } = row;
  const dir = packageDir(options.dataDir, slug, row.sha256);
  const entry = join(dir, manifest.backend.entry);
  // a record can outlive its files (a moved data folder, a restored database): say so and touch nothing else
  if (!(await Bun.file(entry).exists())) {
    throw new Error(
      `The unpacked package of ${slug} is missing at ${dir}. Install it again; its data in mod_${slug} is kept`,
    );
  }
  const databaseUrl = moduleDatabaseUrl(options.databaseUrl, options.secret, slug);
  const common = { id: manifest.id, slug, version: manifest.version, databaseUrl };
  const grants = grantsOf(manifest);
  const isolated = row.trust === "isolated";
  const gateway = gatewayOf(options, modules, grants, isolated);
  const localesDir = join(dir, "locales");

  if (!isolated) {
    const instance = await activateInProcess(entry, {
      ...common,
      process: options.process,
      aiProvider: manifest.permissions.aiProvider,
      providers: options.providers,
      artifacts: manifest.permissions.artifacts,
      artifactLibrary: options.artifactLibrary,
      grants,
      localesDir,
      ...(gateway && { link: gateway }),
    });
    return { instance, grants, dir };
  }
  const host = new HostInstance({
    ...common,
    entry,
    socketDir: options.hosts.socketDir,
    hostScript: options.hosts.hostScript,
    attach: options.hosts.mode === "attach",
    manifest: JSON.stringify(row.manifest),
    ticketSecret: options.secret,
    localesDir,
    ...(gateway && { core: gateway }),
    onCrash: options.onHostCrash,
  });
  await host.start();
  return { instance: host, grants, dir };
}
