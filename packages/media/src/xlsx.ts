import { AppError } from "@mosaic/core";
import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { MAX_SHEET_ROWS } from "./limits.ts";
import { text, unpack, unreadable } from "./office-archive.ts";
import type { Sheet } from "./tables.ts";

const plain = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: false,
  parseTagValue: false,
  isArray: (name) =>
    ["sheet", "Relationship", "si", "row", "c", "xf", "numFmt", "r"].includes(name),
});

const Doc = z.record(z.string(), z.unknown());

/** `A1` to a zero-based column index */
function columnOf(ref: string): number {
  let index = 0;
  for (const char of ref.replace(/[^A-Z]/gi, "").toUpperCase())
    index = index * 26 + char.charCodeAt(0) - 64;
  return index - 1;
}

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === undefined ? [] : [value];

/** The text of a shared string or an inline string: plain `t`, or the runs `r/t` of rich text */
function richText(node: unknown): string {
  const parsed = Doc.safeParse(node);
  if (!parsed.success) return typeof node === "string" ? node : "";
  const own = parsed.data["t"];
  const direct = typeof own === "string" ? own : Doc.safeParse(own).success ? richText(own) : "";
  if (direct !== "") return direct;
  if (typeof parsed.data["#text"] === "string") return parsed.data["#text"];
  return asArray(parsed.data["r"])
    .map((run) => richText(Doc.safeParse(run).success ? run : {}))
    .join("");
}

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/** Excel stores a date as days since 1899-12-30; whether a number is a date depends on its cell format */
function serialToDate(serial: number): string {
  const ms = Math.round((serial - 25569) * 86_400_000);
  const iso = new Date(ms).toISOString();
  return serial % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

function dateStyles(stylesXml: string): Set<number> {
  const result = new Set<number>();
  if (stylesXml === "") return result;
  const root = Doc.parse(plain.parse(stylesXml));
  const sheet = Doc.safeParse(root["styleSheet"]);
  if (!sheet.success) return result;
  const custom = new Set<number>();
  const formats = Doc.safeParse(sheet.data["numFmts"]);
  if (formats.success) {
    for (const format of asArray(formats.data["numFmt"])) {
      const parsed = Doc.safeParse(format);
      if (!parsed.success) continue;
      const code = String(parsed.data["@_formatCode"] ?? "");
      // a format with day, month or year letters outside quotes is a date
      if (/[dmyh]/i.test(code.replaceAll(/"[^"]*"|\[[^\]]*\]|\\./g, "")))
        custom.add(Number(parsed.data["@_numFmtId"]));
    }
  }
  const xfs = Doc.safeParse(sheet.data["cellXfs"]);
  asArray(xfs.success ? xfs.data["xf"] : []).forEach((xf, index) => {
    const parsed = Doc.safeParse(xf);
    const id = parsed.success ? Number(parsed.data["@_numFmtId"]) : NaN;
    if (BUILTIN_DATE_FORMATS.has(id) || custom.has(id)) result.add(index);
  });
  return result;
}

function sheetRows(
  xml: string,
  shared: readonly string[],
  dates: ReadonlySet<number>,
): Sheet["rows"] {
  const root = Doc.parse(plain.parse(xml));
  const worksheet = Doc.safeParse(root["worksheet"]);
  const data = worksheet.success ? Doc.safeParse(worksheet.data["sheetData"]) : null;
  const rows: string[][] = [];
  if (!data?.success) return rows;
  for (const rowNode of asArray(data.data["row"])) {
    const row = Doc.safeParse(rowNode);
    if (!row.success) continue;
    const cells: string[] = [];
    let next = 0;
    for (const cellNode of asArray(row.data["c"])) {
      const cellData = Doc.safeParse(cellNode);
      if (!cellData.success) continue;
      const ref = cellData.data["@_r"];
      const at = typeof ref === "string" ? columnOf(ref) : next;
      next = at + 1;
      const type = cellData.data["@_t"];
      const raw = cellData.data["v"];
      const rawText = typeof raw === "string" ? raw : "";
      let value: string;
      if (type === "s") value = shared[Number(rawText)] ?? "";
      else if (type === "inlineStr") value = richText(cellData.data["is"]);
      else if (type === "b") value = rawText === "1" ? "TRUE" : "FALSE";
      else if (type === "n" || type === undefined) {
        const style = Number(cellData.data["@_s"] ?? 0);
        value =
          rawText !== "" && dates.has(style) && Number.isFinite(Number(rawText))
            ? serialToDate(Number(rawText))
            : rawText;
      } else value = rawText;
      while (cells.length < at) cells.push("");
      cells[at] = value;
    }
    if (cells.some((value) => value !== "")) rows.push(cells);
    if (rows.length >= MAX_SHEET_ROWS + 1) break;
  }
  return rows;
}

/** The sheets of a .xlsx with their text, numbers and dates as the cells show them */
export function xlsxToSheets(bytes: Uint8Array): Sheet[] {
  const files = unpack(
    bytes,
    (name) =>
      name === "xl/workbook.xml" ||
      name === "xl/_rels/workbook.xml.rels" ||
      name === "xl/sharedStrings.xml" ||
      name === "xl/styles.xml" ||
      name.startsWith("xl/worksheets/"),
  );
  const workbookXml = files["xl/workbook.xml"];
  if (!workbookXml) throw unreadable(new Error("no xl/workbook.xml"));
  try {
    const workbook = Doc.parse(plain.parse(text(workbookXml)));
    const sheetsNode = Doc.safeParse(Doc.parse(workbook["workbook"] ?? {})["sheets"]);
    const rels = new Map<string, string>();
    const relRoot = Doc.safeParse(plain.parse(text(files["xl/_rels/workbook.xml.rels"]) || "<a/>"));
    const relationships = Doc.safeParse(
      relRoot.success ? relRoot.data["Relationships"] : undefined,
    );
    for (const rel of asArray(relationships.success ? relationships.data["Relationship"] : [])) {
      const parsed = Doc.safeParse(rel);
      if (parsed.success) rels.set(String(parsed.data["@_Id"]), String(parsed.data["@_Target"]));
    }
    const sharedRoot = Doc.safeParse(plain.parse(text(files["xl/sharedStrings.xml"]) || "<a/>"));
    const sst = Doc.safeParse(sharedRoot.success ? sharedRoot.data["sst"] : undefined);
    const shared = asArray(sst.success ? sst.data["si"] : []).map((item) => richText(item));
    const dates = dateStyles(text(files["xl/styles.xml"]));

    const sheets: Sheet[] = [];
    for (const sheetNode of asArray(sheetsNode.success ? sheetsNode.data["sheet"] : [])) {
      const parsed = Doc.safeParse(sheetNode);
      if (!parsed.success) continue;
      const target = rels.get(String(parsed.data["@_r:id"]));
      const path =
        target === undefined
          ? undefined
          : target.startsWith("/")
            ? target.slice(1)
            : `xl/${target}`;
      const xml = path === undefined ? undefined : files[path];
      if (!xml) continue;
      const rows = sheetRows(text(xml), shared, dates);
      const truncated = rows.length > MAX_SHEET_ROWS;
      sheets.push({
        name: String(parsed.data["@_name"] ?? `Sheet ${sheets.length + 1}`),
        rows: truncated ? rows.slice(0, MAX_SHEET_ROWS) : rows,
        truncated,
      });
    }
    return sheets;
  } catch (error: unknown) {
    throw error instanceof AppError ? error : unreadable(error);
  }
}
