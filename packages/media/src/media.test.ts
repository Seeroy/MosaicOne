import { describe, expect, test } from "bun:test";
import { classify } from "./classify.ts";
import { documentText, paginate } from "./document.ts";
import { MAX_ATTACHMENT_BYTES } from "./limits.ts";
import { type LoadedAttachment, prepareContent } from "./prepare.ts";
import { makeDocx, makePdf, makeXlsx, TINY_PNG } from "./testing/fixtures.ts";
import { decodeText, parseCsv } from "./tables.ts";

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("classify", () => {
  test("decides by the bytes, not by the name or the declared type", () => {
    expect(classify(TINY_PNG, "application/octet-stream", "photo.bin").class).toBe("image");
    expect(classify(makePdf("hi"), "text/plain", "notes.txt").class).toBe("pdf");
    expect(classify(makeDocx({ paragraphs: ["a"] }), "", "report.docx").class).toBe("docx");
    expect(classify(makeXlsx([{ name: "A", rows: [["x"]] }]), "", "sheet.xlsx").class).toBe("xlsx");
    expect(classify(bytesOf("a,b\n1,2"), "text/csv", "t.csv").class).toBe("csv");
    expect(classify(bytesOf("hello"), "text/plain", "a.txt").class).toBe("text");
  });

  test("a renamed binary is not text and a program is refused", () => {
    expect(classify(new Uint8Array([0, 1, 2, 3]), "text/plain", "fake.txt").class).toBe("other");
    expect(() => classify(bytesOf("MZ"), "application/x-msdownload", "setup.exe")).toThrow();
  });

  test("an empty file and one over the limit are refused", () => {
    expect(() => classify(new Uint8Array(), "text/plain", "a.txt")).toThrow();
    expect(() =>
      classify(new Uint8Array(MAX_ATTACHMENT_BYTES + 1), "application/pdf", "a.pdf"),
    ).toThrow();
  });
});

describe("documents become Markdown on our side", () => {
  test("docx: headings, paragraphs and tables", async () => {
    const text = await documentText(
      "docx",
      makeDocx({
        heading: "Quarterly report",
        paragraphs: ["Revenue grew by 12%."],
        table: [
          ["Item", "Amount"],
          ["Licenses", "1 200"],
        ],
      }),
    );
    expect(text).toContain("# Quarterly report");
    expect(text).toContain("Revenue grew by 12%.");
    expect(text).toContain("| Item | Amount |");
    expect(text).toContain("| Licenses | 1 200 |");
  });

  test("xlsx: sheets as tables, dates as dates", async () => {
    // 46000 is 2025-12-09 in Excel serial days
    const text = await documentText(
      "xlsx",
      makeXlsx([
        {
          name: "Statement",
          rows: [
            ["Date", "Merchant", "Sum"],
            [{ date: 46000 }, "Acme Coffee", 4.5],
            [{ date: 46001 }, "Acme Books", 12],
          ],
        },
        { name: "Notes", rows: [["Only a note"]] },
      ]),
    );
    expect(text).toContain("## Statement (3 rows, 3 columns)");
    expect(text).toContain("| 2025-12-09 | Acme Coffee | 4.5 |");
    expect(text).toContain("## Notes");
  });

  test("csv: quotes, semicolons and a legacy Windows-1251 export", async () => {
    expect(parseCsv('a;b\n"x;y";"say ""hi"""\n', 100).rows).toEqual([
      ["a", "b"],
      ["x;y", 'say "hi"'],
    ]);
    // "Привет" in windows-1251
    const legacy = new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]);
    expect(decodeText(legacy)).toBe("Привет");
    const md = await documentText("csv", bytesOf("name,qty\nbolt,4\nnut,9\n"));
    expect(md).toContain("| bolt | 4 |");
  });

  test("pdf: the text layer, page by page", async () => {
    const text = await documentText("pdf", makePdf("Invoice 42 from Acme"));
    expect(text).toContain("--- page 1 ---");
    expect(text).toContain("Invoice 42 from Acme");
  });

  test("a broken archive is an unreadable attachment, not a crash", async () => {
    await expect(documentText("docx", bytesOf("not a zip"))).rejects.toMatchObject({
      code: "ATTACHMENT_UNREADABLE",
    });
  });
});

describe("paginate", () => {
  test("cuts at line ends and loses nothing", () => {
    const text = Array.from({ length: 50 }, (_, index) => `line ${index} ${"x".repeat(30)}`).join(
      "\n",
    );
    const pages = paginate(text, 500);
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.join("")).toBe(text);
    expect(pages.every((page) => page.length <= 500)).toBe(true);
  });
});

const attachment = (over: Partial<LoadedAttachment>): LoadedAttachment => ({
  type: "attachment",
  artifactId: "0198f5a2-0000-7000-8000-000000000001",
  name: "file",
  mime: "application/octet-stream",
  size: 10,
  class: "other",
  bytes: new Uint8Array(),
  ...over,
});

describe("prepareContent routes an attachment by what the model can do", () => {
  const image = attachment({
    class: "image",
    mime: "image/png",
    name: "check.png",
    bytes: TINY_PNG,
  });
  const pdf = attachment({
    class: "pdf",
    mime: "application/pdf",
    name: "bill.pdf",
    bytes: makePdf("Total 99"),
  });

  test("an image goes as a part to a model with vision", async () => {
    const content = await prepareContent("what is this", [image], {
      capabilities: { vision: true, pdf: false },
    });
    expect(Array.isArray(content) && content.some((part) => part.type === "image_url")).toBe(true);
  });

  test("a model without vision gets the description of the vision role", async () => {
    const content = await prepareContent("", [image], {
      capabilities: { vision: false, pdf: false },
      describeImage: async () => "A receipt: milk 3.20, total 3.20",
    });
    const text = JSON.stringify(content);
    expect(text).toContain("A receipt: milk 3.20");
    expect(text).not.toContain("image_url");
  });

  test("with no vision role at all the model is told so", async () => {
    const content = await prepareContent("", [image], {
      capabilities: { vision: false, pdf: false },
    });
    expect(JSON.stringify(content)).toContain("no model that can see");
  });

  test("a pdf goes as a file part, or as text when the model cannot take it", async () => {
    const asFile = await prepareContent("", [pdf], { capabilities: { vision: false, pdf: true } });
    expect(JSON.stringify(asFile)).toContain('"type":"file"');
    const asText = await prepareContent("", [pdf], { capabilities: { vision: false, pdf: false } });
    expect(JSON.stringify(asText)).toContain("Total 99");
    expect(JSON.stringify(asText)).not.toContain('"type":"file"');
  });

  test("a long document is cut and points at read_attachment", async () => {
    const rows = Array.from({ length: 800 }, (_, index) => `item${index},${index}`).join("\n");
    const content = await prepareContent(
      "",
      [attachment({ class: "csv", name: "big.csv", bytes: bytesOf(`name,n\n${rows}`) })],
      {
        capabilities: { vision: false, pdf: false },
      },
    );
    expect(JSON.stringify(content)).toContain("read_attachment");
  });

  test("plain text stays a plain string", async () => {
    expect(await prepareContent("hello", [], { capabilities: { vision: false, pdf: false } })).toBe(
      "hello",
    );
  });
});
