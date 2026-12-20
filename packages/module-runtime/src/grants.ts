import type { Manifest, Setting } from "@mosaic/sdk";

/** derived from the stored manifest, never from the module's word */
export interface ModuleGrants {
  id: string;
  slug: string;
  permissions: Manifest["permissions"];
  exports: readonly string[];
  publishes: readonly string[];
  dependencies: Readonly<Record<string, string>>;
  settings: readonly Setting[];
  shares: Manifest["shares"];
}

export const grantsOf = (manifest: Manifest): ModuleGrants => ({
  id: manifest.id,
  slug: manifest.slug,
  permissions: manifest.permissions,
  exports: manifest.exports,
  publishes: manifest.events.publishes,
  // an optional one grants calls too: whether the callee is there is settled when the call is made
  dependencies: { ...manifest.optionalDependencies, ...manifest.dependencies },
  settings: manifest.settingsSchema,
  shares: manifest.shares,
});

export interface ModuleRef {
  id: string;
  slug: string;
}

/** its own types freely, another module's only if granted */
export function canSubscribe(grants: ModuleGrants, type: string): boolean {
  return type.startsWith(`${grants.id}/`) || grants.permissions.events.subscribe.includes(type);
}
