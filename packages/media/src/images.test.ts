import { describe, expect, test } from "bun:test";
import { fitImage, scanPages } from "./images.ts";
import { MAX_SCAN_PAGES, MODEL_IMAGE_SIDE } from "./limits.ts";
import { type LoadedAttachment, prepareContent } from "./prepare.ts";
import { makePdf, makeScanPdf, TINY_PNG } from "./testing/fixtures.ts";

const pdf = (bytes: Uint8Array): LoadedAttachment => ({
  type: "attachment",
  artifactId: "019d0000-0000-7000-8000-000000000001",
  name: "scan.pdf",
  mime: "application/pdf",
  size: bytes.byteLength,
  class: "pdf",
  bytes,
});

const text = (content: unknown): string => JSON.stringify(content);

describe("pictures on their way to a model", () => {
  test("a small one goes as it is", async () => {
    expect((await fitImage(TINY_PNG, "image/png")).bytes).toBe(TINY_PNG);
  });

  test("a large one is shrunk to the long side of 2048 px, keeping its shape", async () => {
    const large = await new Bun.Image(TINY_PNG).resize(4096, 1024, { fit: "fill" }).png().bytes();
    const fitted = await fitImage(large, "image/png");
    expect(await new Bun.Image(fitted.bytes).metadata()).toMatchObject({
      width: MODEL_IMAGE_SIDE,
      height: 512,
    });
  });

  test("what cannot be decoded is left for the provider to judge", async () => {
    const junk = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    expect((await fitImage(junk, "image/png")).bytes).toBe(junk);
  });
});

describe("a PDF without a text layer", () => {
  test("gives a picture per page, no more than the cap", async () => {
    const scan = await scanPages(pdf(makeScanPdf(MAX_SCAN_PAGES + 2)));
    expect(scan.total).toBe(MAX_SCAN_PAGES + 2);
    expect(scan.pages).toHaveLength(MAX_SCAN_PAGES);
    expect(scan.pages[0]).toMatchObject({ class: "image", mime: "image/png" });
  });

  test("goes to a model that sees as pictures", async () => {
    const content = await prepareContent("read it", [pdf(makeScanPdf(2))], {
      capabilities: { vision: true, pdf: false },
    });
    expect(text(content).match(/data:image\/png;base64/g)).toHaveLength(2);
    expect(text(content)).toContain("Scanned PDF");
  });

  test("goes through the vision role page by page for a model that does not", async () => {
    const seen: string[] = [];
    const content = await prepareContent("read it", [pdf(makeScanPdf(2))], {
      capabilities: { vision: false, pdf: false },
      describeImage: async (page) => {
        seen.push(page.name);
        return `text of ${page.name}`;
      },
    });
    expect(seen).toEqual(["scan.pdf, page 1", "scan.pdf, page 2"]);
    expect(text(content)).toContain("text of scan.pdf, page 2");
    expect(text(content)).not.toContain("image_url");
  });

  test("with nobody to look at it says there is no text; a PDF with text is left alone", async () => {
    const blind = { capabilities: { vision: false, pdf: false } };
    expect(text(await prepareContent("", [pdf(makeScanPdf())], blind))).toContain("has no text");
    const written = await prepareContent("", [pdf(makePdf("Hello Acme"))], {
      capabilities: { vision: true, pdf: false },
    });
    expect(text(written)).toContain("Hello Acme");
    expect(text(written)).not.toContain("image_url");
  });
});
