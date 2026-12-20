export interface ModelChoice {
  providerId: string;
  model: string;
  detected?: unknown;
}

/** The model somebody chose for a chat or a project, if they chose one */
export const modelChoiceOf = (row: {
  providerId: string | null;
  model: string | null;
  modelDetected: unknown;
}): ModelChoice | null =>
  row.providerId && row.model
    ? { providerId: row.providerId, model: row.model, detected: row.modelDetected }
    : null;
