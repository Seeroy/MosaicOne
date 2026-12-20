"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import type { RelatedRecordsProps } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { useContext } from "react";
import { RelatedBlock } from "./RelatedBlock";
import { ModuleSlugContext } from "./module-slug.ts";

/** `RelatedRecords` of a module screen: the module names its entity, the hub knows the rest of the type */
export function ModuleRelated({ entity, id }: RelatedRecordsProps) {
  const slug = useContext(ModuleSlugContext);
  const { data } = useQuery(listModuleRegistryOptions());
  const module = data?.modules.find((candidate) => candidate.slug === slug);
  if (!module) return null;
  return <RelatedBlock record={{ type: `${module.id}/${entity}`, id }} />;
}
