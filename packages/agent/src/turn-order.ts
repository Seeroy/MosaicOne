export interface Spoken {
  id: string;
  runId: string | null;
}

/** The turn a message belongs to: the message that started its run, or itself */
export const turnOf = (message: Spoken, triggers: ReadonlyMap<string, string>): string =>
  (message.runId === null ? undefined : triggers.get(message.runId)) ?? message.id;

/** A message written during an answer is stored before it, in the talk it stands after it */
export function inTurnOrder<T extends Spoken & { role: string }>(
  messages: readonly T[],
  triggers: ReadonlyMap<string, string>,
): T[] {
  const asked = (message: T): number => (message.role === "user" ? 0 : 1);
  return messages.toSorted(
    (left, right) =>
      turnOf(left, triggers).localeCompare(turnOf(right, triggers)) ||
      asked(left) - asked(right) ||
      left.id.localeCompare(right.id),
  );
}
