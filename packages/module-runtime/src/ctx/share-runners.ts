import { ShareTitlesShape } from "../instance.ts";
import type { ModuleRuntime } from "./module-runtime.ts";
import { type Registrations, registeredOf } from "./registrations.ts";

export function shareRunners(registered: Registrations): Pick<ModuleRuntime, "describeShares"> {
  return {
    async describeShares(kind, { userId, ids }) {
      const definition = registeredOf(registered.shares, "share kind", kind);
      const titles = ShareTitlesShape.parse(await definition.describe({ userId, ids }));
      const asked = new Set(ids);
      return titles.filter(({ id }) => asked.has(id));
    },
  };
}
