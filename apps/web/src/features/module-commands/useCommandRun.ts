"use client";

import { type ModuleDraft, runModuleCommandMutation, undoModuleDraft } from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { useToast } from "@/shared/toast/useToast";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import type { TypedCommand } from "./command-text.ts";

export type CommandStage =
  /** asks what goes after the command, and shows why the last try was refused */
  | ({ kind: "form"; problem: Problem | null } & TypedCommand)
  | { kind: "reply"; command: string; text: string }
  | { kind: "confirm"; draft: ModuleDraft };

/** `unknown`: no module has the command; `failed` and `done` have been shown to the owner */
export type CommandEnd = "done" | "unknown" | "failed";

export function useCommandRun() {
  const t = useTranslations("moduleCommands");
  const queryClient = useQueryClient();
  const toast = useToast();
  const offerUndo = useUndoToast();
  const mutation = useMutation({ ...runModuleCommandMutation(), meta: OWN_FEEDBACK });
  const [stage, setStage] = useState<CommandStage | null>(null);
  // a second Enter before the next render must not write twice
  const running = useRef(false);

  const run = async ({ command, args }: TypedCommand): Promise<CommandEnd> => {
    if (running.current) return "failed";
    running.current = true;
    try {
      const result = await mutation.mutateAsync({ body: { command, args } });
      switch (result.outcome) {
        case "unknown":
          return "unknown";
        case "reply":
          setStage({ kind: "reply", command, text: result.text });
          return "done";
        case "confirm":
          setStage({ kind: "confirm", draft: result.draft });
          break;
        case "done": {
          setStage(null);
          const written = result.draft;
          if (written)
            offerUndo(t("done", { title: written.title }), () =>
              undoModuleDraft({ path: { id: written.id }, throwOnError: true }),
            );
          else toast.show(t("read", { command: `/${command}` }));
          break;
        }
        default:
          result satisfies never;
      }
      // a command may have changed anything on screen
      void queryClient.invalidateQueries();
      return "done";
    } catch (error: unknown) {
      setStage({ kind: "form", command, args, problem: toProblem(error) });
      return "failed";
    } finally {
      running.current = false;
    }
  };

  return {
    stage,
    busy: mutation.isPending,
    run,
    ask: (command: string) => setStage({ kind: "form", command, args: "", problem: null }),
    refuse: (typed: TypedCommand, problem: Problem) =>
      setStage({ kind: "form", ...typed, problem }),
    close: () => setStage(null),
  };
}

export type CommandRun = ReturnType<typeof useCommandRun>;
