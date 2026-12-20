"use client";

import {
  createModuleDraftMutation,
  getMainConversationOptions,
  getModuleMessagesOptions,
  type ModuleDraft,
  renderModuleViewMutation,
  runModuleActionMutation,
  schemas,
  sendMessageMutation,
  undoModuleDraftMutation,
} from "@mosaic/api-client";
import { ArrowUUpLeft } from "@phosphor-icons/react";
import { type UiNode, UiNodeSchema } from "@mosaic/renderer";
import {
  type ActionOutcome,
  type ModuleAction,
  ModuleApiError,
  type ModuleHost,
  ModuleHostProvider,
  useLastOpened,
} from "@mosaic/sdk/frontend";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { UiSchema } from "@mosaic/ui/components/ui-schema/render";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { OverLimitDialog } from "@/features/chat/OverLimitDialog";
import { useOverLimit } from "@/features/chat/useOverLimit.ts";
import { ModuleRelated } from "@/features/links/ModuleRelated";
import { ModuleShare } from "@/features/sharing/ModuleShare";
import { ModuleSlugContext } from "@/features/links/module-slug.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { AskedDraft } from "@/shared/modules/AskedDraft";
import { watchModule } from "@/shared/modules/module-changes";
import { toastStore } from "@/shared/toast/toast-store";
import { useMainChatPath } from "@/shared/telegram/useMiniApp";
import { isAppPath } from "@/shared/navigation/app-path";

// typed routes only know app paths, the api checks module paths on load

const problemOf = (error: unknown): Problem =>
  toProblem(error instanceof ModuleApiError ? error.body : error);

const guarded = async (work: () => Promise<ActionOutcome>): Promise<ActionOutcome> => {
  try {
    return await work();
  } catch (error: unknown) {
    toastStore.fail(problemOf(error));
    return { status: "failed" };
  }
};

type Shown =
  | { kind: "draft"; draft: ModuleDraft; settle: (outcome: ActionOutcome) => void }
  | { kind: "view"; node: UiNode };

export function WebModuleHost({ slug, children }: { slug: string; children: ReactNode }) {
  const t = useTranslations("moduleHost");
  const router = useRouter();
  const mainPath = useMainChatPath();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(getModuleMessagesOptions({ path: { slug } }));
  // `guarded` and `takeBack` word every outcome, the same as `host.toast` of module screens
  const action = useMutation({ ...runModuleActionMutation(), meta: OWN_FEEDBACK });
  const create = useMutation({ ...createModuleDraftMutation(), meta: OWN_FEEDBACK });
  const undo = useMutation({ ...undoModuleDraftMutation(), meta: OWN_FEEDBACK });
  const draw = useMutation({ ...renderModuleViewMutation(), meta: OWN_FEEDBACK });
  const send = useMutation({ ...sendMessageMutation(), meta: OWN_FEEDBACK });
  const overLimit = useOverLimit();
  const [shown, setShown] = useState<Shown | null>(null);
  const current = useRef<Shown | null>(null);
  // a leaving sheet still draws its content
  const last = useLastOpened(shown);

  // changes by the module or the agent reach the open screen without reload
  useEffect(
    () =>
      watchModule(slug, () => void queryClient.invalidateQueries({ queryKey: ["module", slug] })),
    [slug, queryClient],
  );

  const show = (next: Shown | null): void => {
    // an undecided card replaced by another stays on the home screen
    if (current.current?.kind === "draft") current.current.settle({ status: "waiting" });
    current.current = next;
    setShown(next);
  };

  const decided = (outcome: ActionOutcome): void => {
    if (current.current?.kind === "draft") current.current.settle(outcome);
    current.current = null;
    setShown(null);
  };

  const ask = (draft: ModuleDraft): Promise<ActionOutcome> =>
    new Promise((settle) => show({ kind: "draft", draft, settle }));

  const navigate = (to: string, options?: { replace?: boolean }): void => {
    if (!isAppPath(to)) return;
    if (options?.replace) router.replace(to);
    else router.push(to);
  };

  const takeBack = async (id: string): Promise<void> => {
    try {
      await undo.mutateAsync({ path: { id } });
      toastStore.show(t("undone"));
    } catch (error: unknown) {
      toastStore.fail(problemOf(error));
    }
    await queryClient.invalidateQueries();
  };

  const perform = async (wanted: ModuleAction): Promise<ActionOutcome> => {
    if ("navigate" in wanted) {
      navigate(wanted.navigate);
      return { status: "done", result: null };
    }
    if ("ask" in wanted) {
      const main = await queryClient.fetchQuery(getMainConversationOptions());
      const sent = await overLimit.guard((consent) =>
        send.mutateAsync({
          path: { id: main.id },
          body: { text: wanted.ask, channel: "web", attachmentIds: [], ...consent },
        }),
      );
      if (sent === null) return { status: "declined" };
      router.push(mainPath);
      return { status: "done", result: null };
    }
    if ("open" in wanted) {
      const asked = schemas.zModuleViewRequest.parse({ view: wanted.open, params: wanted.params });
      const view = await draw.mutateAsync({
        path: { slug },
        body: { view: asked.view, ...(asked.params && { params: asked.params }) },
      });
      show({ kind: "view", node: UiNodeSchema.parse(view.node) });
      return { status: "done", result: null };
    }
    const answer = await action.mutateAsync({
      body: schemas.zModuleAction.parse({ module: slug, tool: wanted.tool, input: wanted.input }),
    });
    if (answer.outcome === "confirm")
      return answer.draft ? ask(answer.draft) : { status: "waiting" };
    const written = answer.draft;
    if (written) {
      toastStore.show(t("done"), {
        label: t("undo"),
        icon: ArrowUUpLeft,
        onClick: () => void takeBack(written.id),
      });
      await queryClient.invalidateQueries();
    }
    return { status: "done", result: answer.result };
  };

  const host: ModuleHost = {
    locale: data.locale,
    messages: data.messages,
    navigate,
    back: () => router.back(),
    toast: {
      show: (message, options) => {
        const back = options?.undo;
        toastStore.show(
          message,
          back ? { label: t("undo"), icon: ArrowUUpLeft, onClick: back } : options?.action,
        );
      },
      fail: (error) => toastStore.fail(problemOf(error)),
    },
    run: (wanted) => guarded(() => perform(wanted)),
    propose: (entity, payload) =>
      guarded(async () =>
        ask(
          await create.mutateAsync({
            body: schemas.zModuleDraftCreate.parse({ module: slug, entity, payload }),
          }),
        ),
      ),
    Related: ModuleRelated,
    Share: ModuleShare,
  };

  return (
    <ModuleHostProvider host={host}>
      <ModuleSlugContext value={slug}>{children}</ModuleSlugContext>
      <OverLimitDialog prompt={overLimit.prompt} />
      <Dialog open={shown !== null} onOpenChange={(open) => !open && show(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          {last?.value.kind === "view" && (
            <>
              <DialogTitle>{t("view")}</DialogTitle>
              <UiSchema
                schema={last.value.node}
                options={{
                  locale: data.locale,
                  onNavigate: navigate,
                  onAction: async (next) => {
                    await host.run(next);
                  },
                }}
              />
            </>
          )}
          {last?.value.kind === "draft" && (
            <AskedDraft key={last.opening} initial={last.value.draft} onDecided={decided} />
          )}
        </DialogContent>
      </Dialog>
    </ModuleHostProvider>
  );
}
