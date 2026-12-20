/** Waiting writes of one answer of the model are offered as one card; a deletion always stands alone */
export const cardGroup = (call: { runId: string; step: number; kind: string }): string | null =>
  call.kind === "write" && call.step > 0 ? `${call.runId}:${call.step}` : null;

export function parseCardGroup(group: string): { runId: string; step: number } | null {
  const found = /^([0-9a-f-]{36}):(\d{1,4})$/.exec(group);
  const [, runId, step] = found ?? [];
  return runId === undefined || step === undefined ? null : { runId, step: Number(step) };
}
