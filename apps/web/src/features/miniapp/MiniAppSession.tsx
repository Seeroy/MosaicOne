"use client";

import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import type { TelegramWebApp } from "@/shared/telegram/webapp";
import {
  getCurrentSessionOptions,
  signInFromMiniAppMutation,
  getCurrentSessionQueryKey,
} from "@mosaic/api-client";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect } from "react";
import { isInvited } from "./invitation.ts";
import { MiniAppFailure } from "./MiniAppFailure";
import { MiniAppJoin } from "./MiniAppJoin";
import { MiniAppSplash } from "./MiniAppSplash";

export function MiniAppSession({ app, children }: { app: TelegramWebApp; children: ReactNode }) {
  const t = useTranslations("miniApp");
  const queryClient = useQueryClient();
  const session = useQuery({ ...getCurrentSessionOptions(), retry: false });
  const signIn = useMutation({ ...signInFromMiniAppMutation(), meta: OWN_FEEDBACK });
  const unauthenticated = session.isError && toProblem(session.error).code === "UNAUTHENTICATED";

  const stranger = signIn.isError && toProblem(signIn.error).code === "UNAUTHENTICATED";
  const signedIn = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey() });

  const { mutate } = signIn;
  const idle = signIn.isIdle;
  useEffect(() => {
    if (!unauthenticated || !idle) return;
    mutate(
      { body: { initData: app.initData } },
      {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getCurrentSessionQueryKey() }),
      },
    );
  }, [unauthenticated, idle, mutate, app, queryClient]);

  if (session.data) return <>{children}</>;
  if (stranger && isInvited(app.initData))
    return <MiniAppJoin initData={app.initData} onJoined={() => void signedIn()} />;
  if (signIn.isError) return <MiniAppFailure error={signIn.error} onRetry={() => signIn.reset()} />;
  if (session.isError && !unauthenticated)
    return <MiniAppFailure error={session.error} onRetry={() => void session.refetch()} />;
  return <MiniAppSplash label={t("signingIn")} />;
}
