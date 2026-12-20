interface Candidate {
  destructive: boolean;
  available: boolean;
  interrupted: boolean;
}

/** First draft safe to save with one tap: not a deletion, interrupted save or stopped module */
export const mainDraftOf = <T extends Candidate>(drafts: readonly T[]): T | null =>
  drafts.find((draft) => draft.available && !draft.destructive && !draft.interrupted) ?? null;
