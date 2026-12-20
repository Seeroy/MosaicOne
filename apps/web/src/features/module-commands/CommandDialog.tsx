"use client";

import { useLastOpened } from "@mosaic/sdk/frontend";
import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { AskedDraft } from "@/shared/modules/AskedDraft";
import { CommandForm } from "./CommandForm";
import { CommandHeader } from "./CommandHeader";
import { CommandReply } from "./CommandReply";
import type { CommandRun } from "./useCommandRun.ts";
import { useModuleCommands } from "./useModuleCommands.ts";

/** The window of a command: what goes after it, its answer, a refusal or the card that waits for a yes */
export function CommandDialog({ runner }: { runner: CommandRun }) {
  const commands = useModuleCommands(runner.stage !== null);
  // a leaving window still draws what it showed
  const last = useLastOpened(runner.stage);
  const stage = last?.value;
  const listed = (name: string) => commands.find((item) => item.command === name);

  const submit = async (command: string, args: string): Promise<void> => {
    // gone between the list and the run, such as a package removed meanwhile
    if ((await runner.run({ command, args })) === "unknown")
      runner.refuse({ command, args }, { code: "NOT_FOUND" });
  };

  return (
    <Dialog open={runner.stage !== null} onOpenChange={(open) => !open && runner.close()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        {stage?.kind === "form" && (
          <>
            <CommandHeader name={stage.command} command={listed(stage.command)} />
            <CommandForm
              key={last?.opening}
              initial={stage.args}
              problem={stage.problem}
              busy={runner.busy}
              onRun={(args) => void submit(stage.command, args)}
            />
          </>
        )}
        {stage?.kind === "reply" && (
          <>
            <CommandHeader name={stage.command} command={listed(stage.command)} />
            <CommandReply text={stage.text} onClose={runner.close} />
          </>
        )}
        {stage?.kind === "confirm" && (
          <AskedDraft key={stage.draft.id} initial={stage.draft} onDecided={runner.close} />
        )}
      </DialogContent>
    </Dialog>
  );
}
