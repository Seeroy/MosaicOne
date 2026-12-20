import { describe, expect, test } from "bun:test";
import { SANDBOX_CSP } from "../sandbox.ts";
import { type DiagramColors, diagramDocument } from "./diagram-document.ts";

const COLORS: DiagramColors = {
  dark: true,
  background: "#0a0a0b",
  surface: "#16161a",
  node: "#24242a",
  text: "#f4f1ea",
  line: "#aaa79f",
  accent: "#f5a623",
};

const count = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;

describe("the sandbox of a diagram", () => {
  const hostile = 'graph TD; A["</script><script>alert(1)</script><!--<script>"]';

  test("the source cannot leave its script", () => {
    const doc = diagramDocument(hostile, "window.lib = 1;", COLORS);
    expect(count(doc, /<script/gi)).toBe(2);
    expect(count(doc, /<\/script/gi)).toBe(2);
    expect(doc).not.toContain("alert(1)</");
  });

  test("the network is blocked before the library runs", () => {
    const doc = diagramDocument("graph TD; A-->B", "window.lib = 1;", COLORS);
    expect(doc.indexOf(SANDBOX_CSP)).toBeGreaterThan(-1);
    expect(doc.indexOf(SANDBOX_CSP)).toBeLessThan(doc.indexOf("<script"));
    expect(doc).toContain('"securityLevel":"strict"');
  });

  test("the real library fits into a script element", async () => {
    const path = Bun.resolveSync("mermaid/dist/mermaid.min.js", import.meta.dir);
    const doc = diagramDocument("graph TD; A-->B", await Bun.file(path).text(), COLORS);
    // an opening tag inside would swallow the closing one after a comment mark in the library
    expect(count(doc, /<script/gi)).toBe(2);
    expect(count(doc, /<\/script/gi)).toBe(2);
  });
});
