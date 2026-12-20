"use client";

import {
  listAiProviderKindsOptions,
  listAiProvidersOptions,
  listAiRolesOptions,
  type ThinkingLevel,
} from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

const NONE: ThinkingLevel[] = [];

/** null asks for the provider of the `chat` role */
export function useThinkingLevels(providerId: string | null | undefined): ThinkingLevel[] {
  const kinds = useQuery(listAiProviderKindsOptions());
  const providers = useQuery(listAiProvidersOptions());
  const roles = useQuery({ ...listAiRolesOptions(), enabled: providerId === null });
  const id =
    providerId === null
      ? roles.data?.roles.find((role) => role.role === "chat")?.providerId
      : providerId;
  const kind = providers.data?.providers.find((provider) => provider.id === id)?.kind;
  return kinds.data?.kinds.find((item) => item.kind === kind)?.thinkingLevels ?? NONE;
}
