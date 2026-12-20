"use client";

import type { Action, UiNode } from "@mosaic/renderer";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { useToast } from "@/shared/toast/useToast";
import { isAppPath } from "@/shared/navigation/app-path";

// typed routes only know app paths, the api checks module paths on load

interface ViewActions {
  /** sent to the chat as the owner's message */
  ask(text: string): void;
  /** `tool` or `open` action of this call's view, run under the write policy */
  run(
    toolCallId: string,
    action: Extract<Action, { tool: string } | { open: string }>,
  ): Promise<void>;
}

const ActionsContext = createContext<ViewActions | null>(null);
export const ViewActionsProvider = ActionsContext.Provider;

export function ViewBlock({ node, toolCallId }: { node: UiNode; toolCallId: string | null }) {
  const t = useTranslations("chat");
  const router = useRouter();
  const toast = useToast();
  const actions = useContext(ActionsContext);

  const onAction = async (action: Action): Promise<void> => {
    if ("ask" in action) {
      actions?.ask(action.ask);
      return;
    }
    if ("navigate" in action) {
      if (isAppPath(action.navigate)) router.push(action.navigate);
      return;
    }
    if (!actions || toolCallId === null) {
      toast.show(t("viewActionUnavailable"));
      return;
    }
    await actions.run(toolCallId, action);
  };

  return (
    <UiSchema
      schema={node}
      options={{
        onAction,
        onNavigate: (to) => {
          if (isAppPath(to)) router.push(to);
        },
      }}
    />
  );
}
