import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "./markdown.tsx";
import { MarkdownNavigationContext } from "./markdown-link.tsx";

const html = (text: string): string =>
  renderToStaticMarkup(
    <MarkdownNavigationContext value={() => undefined}>
      <Markdown>{text}</Markdown>
    </MarkdownNavigationContext>,
  );

describe("links of an answer", () => {
  test("a record of the hub opens in place", () => {
    const out = html("[Buy milk](/m/tasks/a1)");
    expect(out).toContain('<a href="/m/tasks/a1" class=');
    expect(out).not.toContain("_blank");
  });

  test("an outside address keeps a new tab without the referrer", () => {
    expect(html("[Acme](https://acme.test)")).toContain(
      'href="https://acme.test" target="_blank" rel="noopener noreferrer nofollow"',
    );
  });

  test("a path that may leave the app is never an in-place link", () => {
    for (const href of ["//evil.test/x", "/%2F%2Fevil.test", "/%5Cevil.test"]) {
      const out = html(`[x](${href})`);
      expect(out).toContain('target="_blank"');
    }
    expect(html("[x](javascript:alert(1))")).not.toContain("javascript:");
  });
});
