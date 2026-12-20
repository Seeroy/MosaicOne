"use client";

import {
  addArtifactVersionMutation,
  bulkArtifactsMutation,
  createArtifactMutation,
  emptyArtifactTrashMutation,
  getArtifactOptions,
  getArtifactUsageOptions,
  listArtifactOriginsOptions,
  listArtifactsOptions,
  listArtifactVersionsOptions,
  restoreArtifactVersionMutation,
  updateArtifactMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OWN_FEEDBACK, QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { operationOf } from "@/shared/api/query-operation";

type ListQuery = NonNullable<NonNullable<Parameters<typeof listArtifactsOptions>[0]>["query"]>;

export const PAGE_SIZE = 48;

/** One root key: any change can affect lists, details and the quota */
export function isArtifactQuery(key: readonly unknown[]): boolean {
  return /artifact/i.test(operationOf(key) ?? "");
}

export function useArtifactList(query: ListQuery) {
  return useQuery({ ...listArtifactsOptions({ query }), placeholderData: (previous) => previous });
}

export function useArtifactOrigins(trashed: boolean) {
  return useQuery(listArtifactOriginsOptions({ query: { trashed: trashed ? "true" : "false" } }));
}

export function useArtifactUsage() {
  return useQuery(getArtifactUsageOptions());
}

export function useArtifactDetail(id: string, version?: number, enabled = true) {
  return useQuery({
    ...getArtifactOptions({ path: { id }, ...(version !== undefined && { query: { version } }) }),
    enabled,
  });
}

export function useArtifactVersions(id: string) {
  return useQuery(listArtifactVersionsOptions({ path: { id } }));
}

export function useArtifactActions() {
  const queryClient = useQueryClient();
  const refresh = (): Promise<void> =>
    queryClient.invalidateQueries({ predicate: (query) => isArtifactQuery(query.queryKey) });
  return {
    // the library words the outcome of each bulk action under its own header
    bulk: useMutation({ ...bulkArtifactsMutation(), onSuccess: refresh, meta: OWN_FEEDBACK }),
    update: useMutation({ ...updateArtifactMutation(), onSuccess: refresh }),
    upload: useMutation({ ...createArtifactMutation(), onSuccess: refresh, meta: OWN_FEEDBACK }),
    addVersion: useMutation({ ...addArtifactVersionMutation(), onSuccess: refresh }),
    restoreVersion: useMutation({
      ...restoreArtifactVersionMutation(),
      onSuccess: refresh,
      meta: QUIET_SUCCESS,
    }),
    emptyTrash: useMutation({
      ...emptyArtifactTrashMutation(),
      onSuccess: refresh,
      meta: OWN_FEEDBACK,
    }),
    refresh,
  };
}
