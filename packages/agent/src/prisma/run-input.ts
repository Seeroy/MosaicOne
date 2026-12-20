import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import type { RoleClient } from "@mosaic/ai";
import {
  type AttachmentService,
  attachmentsOf,
  type LoadedAttachment,
  prepareContent,
} from "@mosaic/media";
import { replyNotes } from "../reply-notes.ts";
import { screenNote } from "../screen.ts";
import type { ExecutorDeps } from "./executor.ts";
import type { TriggerRecord } from "./run-record.ts";
import { attachRecording } from "./voice.ts";

/** What the owner sent, with the files and the recording as the model of the run can take them */
export async function userContentOf(
  deps: ExecutorDeps,
  trigger: TriggerRecord,
  role: RoleClient,
  attachments: AttachmentService,
  describe: ((attachment: LoadedAttachment) => Promise<string>) | undefined,
): Promise<string | ChatCompletionContentPart[]> {
  const text = [trigger.text, screenNote(trigger.parts), replyNotes(trigger.parts)]
    .filter(Boolean)
    .join("\n");
  const content = await prepareContent(text, await attachments.load(attachmentsOf(trigger.parts)), {
    capabilities: role.capabilities,
    describeImage: describe && ((item) => describe(item)),
  });
  // collected messages may hold more than one recording
  let heard = content;
  for (const part of Array.isArray(trigger.parts) ? trigger.parts : [])
    heard = await attachRecording(heard, [part], role, deps.voiceFile, (message) =>
      deps.log?.(message),
    );
  return heard;
}
