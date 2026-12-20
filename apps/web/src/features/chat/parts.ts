// where the main conversation switches between its parts (ADR-0048)

export interface Talk {
  currentPartId: string | null;
  parts: ReadonlyArray<{ id: string | null; startedAt: Date }>;
}

export interface Divider {
  /** the part that goes on below the line */
  partId: string | null;
  /** new: starts here, resumed: started earlier and continues */
  kind: "new" | "resumed";
  since: Date | null;
  /** the current part offers to merge with the previous one */
  canRejoin: boolean;
}

interface Row {
  id: string;
  partId: string | null;
  createdAt: Date;
}

export interface Dividers {
  /** the lines drawn above messages, by message id */
  above: ReadonlyMap<string, Divider>;
  /** the line under the last message, when the next one goes to another part */
  end: Divider | null;
}

function divider(talk: Talk, partId: string | null, after: Date): Divider {
  const since = talk.parts.find((part) => part.id === partId)?.startedAt ?? null;
  const kind = partId !== null && since !== null && since > after ? "new" : "resumed";
  return { partId, kind, since, canRejoin: kind === "new" && partId === talk.currentPartId };
}

export function dividersOf(rows: readonly Row[], talk: Talk | null, hasNewer: boolean): Dividers {
  const above = new Map<string, Divider>();
  if (talk === null) return { above, end: null };
  let previous: Row | undefined;
  for (const row of rows) {
    if (previous && previous.partId !== row.partId)
      above.set(row.id, divider(talk, row.partId, previous.createdAt));
    previous = row;
  }
  const moved = !hasNewer && previous !== undefined && previous.partId !== talk.currentPartId;
  return {
    above,
    end: moved && previous ? divider(talk, talk.currentPartId, previous.createdAt) : null,
  };
}
