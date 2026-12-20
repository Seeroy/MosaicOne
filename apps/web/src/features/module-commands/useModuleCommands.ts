"use client";

import { listModuleCommandsOptions, type ModuleCommand } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

const NONE: readonly ModuleCommand[] = [];

/** The commands of the modules the account sees; empty until they are known */
export function useModuleCommands(enabled = true): readonly ModuleCommand[] {
  const { data } = useQuery({ ...listModuleCommandsOptions(), enabled });
  return data?.commands ?? NONE;
}
