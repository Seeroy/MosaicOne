"use client";

import {
  addProjectFilesMutation,
  createProjectMutation,
  deleteProjectMutation,
  getProjectOptions,
  getProjectQueryKey,
  listConversationsQueryKey,
  listProjectsQueryKey,
  listProjectsOptions,
  removeProjectFileMutation,
  updateProjectMutation,
} from "@mosaic/api-client";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";

async function refreshProjects(queryClient: QueryClient, id?: string): Promise<void> {
  await Promise.all(
    [
      listProjectsQueryKey(),
      listConversationsQueryKey(),
      ...(id === undefined ? [] : [getProjectQueryKey({ path: { id } })]),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function useProjects() {
  const queryClient = useQueryClient();
  const query = useQuery(listProjectsOptions());
  const create = useMutation({
    ...createProjectMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => refreshProjects(queryClient),
  });
  return { projects: query.data?.projects ?? [], loading: query.isPending, create };
}

export function useProject(id: string) {
  const queryClient = useQueryClient();
  const query = useQuery(getProjectOptions({ path: { id } }));
  const onSuccess = (): Promise<void> => refreshProjects(queryClient, id);
  const t = useTranslations("projects");
  return {
    query,
    // the cards of the project page word both outcomes themselves
    update: useMutation({ ...updateProjectMutation(), onSuccess, meta: OWN_FEEDBACK }),
    // do not refetch the removed project page, it would get 404
    remove: useMutation({ ...deleteProjectMutation(), meta: OWN_FEEDBACK }),
    addFiles: useMutation({
      ...addProjectFilesMutation(),
      onSuccess,
      meta: { success: t("filesAdded"), error: false },
    }),
    removeFile: useMutation({ ...removeProjectFileMutation(), onSuccess, meta: OWN_FEEDBACK }),
    refresh: onSuccess,
  };
}
