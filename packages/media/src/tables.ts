/** Tables as Markdown: a CSV and the sheets of a workbook end up in the same shape */

export interface Sheet {
  name: string;
  rows: string[][];
  /** the sheet had more rows than were read */
  truncated: boolean;
}

/** UTF-8 when the bytes are valid UTF-8, else Windows-1251: the exports of Russian banks and 1C come that way */
export function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1251").decode(bytes);
  }
}

function detectDelimiter(head: string): string {
  const line = head.split(/\r?\n/, 1)[0] ?? "";
  const candidates = [",", ";", "\t"] as const;
  let best: string = ",";
  let most = 0;
  for (const candidate of candidates) {
    const count = line.split(candidate).length - 1;
    if (count > most) {
      most = count;
      best = candidate;
    }
  }
  return best;
}

/** RFC 4180 with quoted fields, doubled quotes and line breaks inside quotes */
export function parseCsv(text: string, maxRows: number): { rows: string[][]; truncated: boolean } {
  const delimiter = detectDelimiter(text.slice(0, 2000));
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let truncated = false;
  const endRow = (): void => {
    row.push(field);
    field = "";
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      endRow();
      if (rows.length >= maxRows) {
        truncated = index < text.length - 1;
        return { rows, truncated };
      }
    } else field += char;
  }
  if (field !== "" || row.length > 0) endRow();
  return { rows, truncated };
}

const cell = (value: string): string =>
  value
    .replaceAll("|", "\\|")
    .replaceAll(/\s*\n\s*/g, " ")
    .trim();

/** `| a | b |` lines with a header rule after the first row */
function tableLines(rows: readonly string[][]): string[] {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (width === 0) return [];
  const padded = rows.map((row) =>
    Array.from({ length: width }, (_, index) => cell(row[index] ?? "")),
  );
  const [head, ...body] = padded;
  if (!head) return [];
  return [
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...body.map((line) => `| ${line.join(" | ")} |`),
  ];
}

export function sheetMarkdown(sheet: Sheet): string {
  const width = sheet.rows.reduce((max, row) => Math.max(max, row.length), 0);
  const lines = [
    `## ${sheet.name} (${sheet.rows.length}${sheet.truncated ? "+" : ""} rows, ${width} columns)`,
    "",
    ...tableLines(sheet.rows),
  ];
  if (sheet.truncated) lines.push("", "_The sheet is longer; the rest was not read._");
  return lines.join("\n");
}
