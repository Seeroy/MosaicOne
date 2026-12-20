import type { HostInstance } from "../host/host-instance.ts";
import type { ModuleGrants } from "../grants.ts";
import { readOwnerGrants } from "../owner-grants.ts";
import type { ProviderSpec } from "../provider-wire.ts";
import { remoteProvider } from "../remote-provider.ts";
import type { ManagerOptions } from "./options.ts";

/** The AI providers the core registered on behalf of isolated modules */
export class HostProviders {
  private readonly disposers = new Map<string, Array<() => void>>();

  constructor(private readonly options: ManagerOptions) {}

  /** registered with or without the grant, which is checked at every call, so no restart is needed (ADR-0039) */
  register(grants: ModuleGrants, specs: readonly ProviderSpec[], host: HostInstance): void {
    const sink = this.options.providers;
    if (!sink) return;
    const granted = readOwnerGrants(this.options.prisma);
    for (const spec of specs) {
      const { definition, hooks } = remoteProvider({
        module: grants,
        spec,
        host,
        granted: () => granted(grants.slug, "aiProvider"),
        audit: async (entry) => this.options.core?.audit.access(grants, entry),
      });
      const dispose = sink.register(definition, grants.slug, hooks);
      this.disposers.set(grants.slug, [...(this.disposers.get(grants.slug) ?? []), dispose]);
    }
  }

  drop(slug: string): void {
    for (const dispose of this.disposers.get(slug) ?? []) dispose();
    this.disposers.delete(slug);
  }
}
