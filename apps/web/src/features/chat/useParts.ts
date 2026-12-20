import {
  continueConversationPartMutation,
  rejoinConversationPartMutation,
  startConversationPartMutation,
} from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";

export interface PartActions {
  /** the next message starts a new part of the main conversation */
  start(): void;
  /** the talk the message belongs to goes on */
  continueFrom(messageId: string): void;
  /** joins the new part with the one before it */
  rejoin(partId: string): void;
}

export function useParts(
  conversationId: string,
  done: () => Promise<void>,
  fail: (error: unknown) => void,
): PartActions {
  const options = { onSuccess: () => void done(), onError: fail };
  const meta = OWN_FEEDBACK;
  const start = useMutation({ ...startConversationPartMutation(), meta });
  const resume = useMutation({ ...continueConversationPartMutation(), meta });
  const join = useMutation({ ...rejoinConversationPartMutation(), meta });
  const path = { id: conversationId };
  return {
    start: () => start.mutate({ path }, options),
    continueFrom: (messageId) => resume.mutate({ path, body: { messageId } }, options),
    rejoin: (partId) => join.mutate({ path: { ...path, partId } }, options),
  };
}
