import { createContext, useContext } from "react";
import type { ModuleHost } from "./host-types.ts";

export const HostContext = createContext<ModuleHost | null>(null);

export function useHost(): ModuleHost {
  const host = useContext(HostContext);
  if (host === null) throw new Error("This hook works only inside a module component");
  return host;
}
