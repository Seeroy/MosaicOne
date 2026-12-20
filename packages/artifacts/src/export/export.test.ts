import { describe, expect, test } from "bun:test";
import { unzipSync } from "fflate";
import { exportDocument, MAX_EXPORT_CHARS } from "./index.ts";
import { parseMarkdown } from "./markdown.ts";

const MARKDOWN = `# Отчёт Acme

Привет, **мир** и _курсив_ &amp; [сайт](https://acme.test) → дальше 🙂

- [x] Сделано
- [ ] Не сделано
  1. вложенный

3. третий
4. четвёртый

> Цитата с \`кодом\`

\`\`\`ts
const имя = "alex@acme.test";
\`\`\`

| Статья | Сумма |
| --- | ---: |
| Аренда | 100 ₽ |

---

![схема](https://acme.test/a.png) <script>alert(1)</script> [плохая](javascript:alert(1))
`;

const source = (text: string, kind: "document" | "code" = "document") => ({
  artifact: { kind, title: "Отчёт" },
  bytes: new TextEncoder().encode(text),
  fileName: "Отчёт.md",
});

const wordXml = async (text: string): Promise<string> => {
  const file = await exportDocument(source(text), "docx");
  return new TextDecoder().decode(unzipSync(file.bytes)["word/document.xml"]);
};

describe("the export of a document", () => {
  test("raw HTML and script addresses never reach the blocks", () => {
    const parsed = JSON.stringify(parseMarkdown(MARKDOWN));
    expect(parsed).not.toContain("<script>");
    expect(parsed).not.toContain("javascript:");
    expect(parsed).toContain("& ");
  });

  test("Word keeps the Cyrillic text, the ticks and the table", async () => {
    const file = await exportDocument(source(MARKDOWN), "docx");
    expect(file.fileName).toBe("Отчёт.docx");
    const xml = await wordXml(MARKDOWN);
    for (const part of [
      "Отчёт Acme",
      "курсив",
      "☒ ",
      "☐ ",
      "Не сделано",
      "Аренда",
      "const имя",
      "<w:tbl>",
    ]) {
      expect(xml).toContain(part);
    }
  });

  test("a control character does not break the XML of Word", async () => {
    expect(await wordXml("a\u0001b\u000bc")).toContain("abc");
  });

  test("the PDF embeds a font with Cyrillic and gives its text back", async () => {
    const file = await exportDocument(source(MARKDOWN), "pdf");
    expect(file.fileName).toBe("Отчёт.pdf");
    expect(new TextDecoder().decode(file.bytes.slice(0, 5))).toBe("%PDF-");
    const { extractText, getDocumentProxy } = await import("unpdf");
    const { text } = await extractText(await getDocumentProxy(file.bytes), { mergePages: true });
    for (const part of [
      "Отчёт Acme",
      "Аренда",
      "const имя",
      "Цитата",
      "Не сделано",
      "вложенный",
      "→",
    ]) {
      expect(text).toContain(part);
    }
  });

  test("an empty document still makes both files", async () => {
    expect((await exportDocument(source(""), "pdf")).bytes.length).toBeGreaterThan(0);
    expect((await exportDocument(source(""), "docx")).bytes.length).toBeGreaterThan(0);
  });

  test("one endless word does not hang the layout of a PDF", async () => {
    expect((await exportDocument(source("я".repeat(100_000)), "pdf")).bytes.length).toBeGreaterThan(
      0,
    );
  });

  test("only a document of a bearable length is exported", async () => {
    await expect(exportDocument(source("x", "code"), "pdf")).rejects.toMatchObject({
      code: "ARTIFACT_NOT_DOCUMENT",
    });
    await expect(
      exportDocument(source("x".repeat(MAX_EXPORT_CHARS + 1)), "docx"),
    ).rejects.toMatchObject({ code: "ARTIFACT_EXPORT_TOO_LARGE" });
  });
});
