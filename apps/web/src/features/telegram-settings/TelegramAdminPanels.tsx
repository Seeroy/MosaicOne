"use client";

import {
  getTelegramConnectionOptions,
  getTelegramConnectionQueryKey,
  type TelegramConnection,
} from "@mosaic/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { BehaviourPanel } from "./BehaviourPanel";
import { BotPanel } from "./BotPanel";
import { MiniAppPanel } from "./MiniAppPanel";
import { OwnerPanel } from "./OwnerPanel";

export function TelegramAdminPanels() {
  const queryClient = useQueryClient();
  const connection = useQuery(getTelegramConnectionOptions());
  const saved = (next: TelegramConnection): void => {
    queryClient.setQueryData(getTelegramConnectionQueryKey(), next);
  };

  if (connection.isError) return <ProblemNotice problem={toProblem(connection.error)} />;
  if (!connection.data) return null;
  return (
    <>
      <BotPanel connection={connection.data} onSaved={saved} />
      <MiniAppPanel connection={connection.data} onSaved={saved} />
      <OwnerPanel telegramId={connection.data.ownerTelegramId} />
      <BehaviourPanel commands={connection.data.commands} />
    </>
  );
}
