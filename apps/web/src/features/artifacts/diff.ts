export type DiffRow =
  | { type: "same"; left: string; right: string }
  | { type: "del"; left: string; right: null }
  | { type: "add"; left: null; right: string };

/** Above this many cells the table is too big, fall back to a plain replace */
const MAX_CELLS = 4_000_000;

/** Line diff based on the longest common subsequence */
export function diffLines(before: string, after: string): DiffRow[] {
  const a = before === "" ? [] : before.split("\n");
  const b = after === "" ? [] : after.split("\n");
  if (a.length * b.length > MAX_CELLS) {
    return [
      ...a.map((line): DiffRow => ({ type: "del", left: line, right: null })),
      ...b.map((line): DiffRow => ({ type: "add", left: null, right: line })),
    ];
  }
  // lengths[i][j] is the number of lines shared by a[i..] and b[j..]
  const lengths = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  );
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      const row = lengths[i];
      const below = lengths[i + 1];
      if (!row || !below) continue;
      row[j] = a[i] === b[j] ? (below[j + 1] ?? 0) + 1 : Math.max(below[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const left = a[i];
    const right = b[j];
    if (left !== undefined && right !== undefined && left === right) {
      rows.push({ type: "same", left, right });
      i += 1;
      j += 1;
    } else if (
      left !== undefined &&
      (right === undefined || (lengths[i + 1]?.[j] ?? 0) >= (lengths[i]?.[j + 1] ?? 0))
    ) {
      rows.push({ type: "del", left, right: null });
      i += 1;
    } else if (right !== undefined) {
      rows.push({ type: "add", left: null, right });
      j += 1;
    }
  }
  return rows;
}
