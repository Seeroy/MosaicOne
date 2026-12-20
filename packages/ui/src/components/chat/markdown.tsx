"use client";

import { CodeBlock } from "@mosaic/ui/components/chat/code-block";
import { MarkdownLink } from "@mosaic/ui/components/chat/markdown-link";
import { markdownBlocks } from "@mosaic/ui/lib/markdown-blocks";
import { cn } from "@mosaic/ui/lib/utils";
import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// defined once: a component made anew on every render would remount the whole answer on every chunk
const COMPONENTS: Components = {
  a: ({ href, children: label }) => <MarkdownLink href={href}>{label}</MarkdownLink>,
  img: () => null,
  h1: ({ children: label }) => <h3 className="text-[1.2em] font-semibold">{label}</h3>,
  h2: ({ children: label }) => <h3 className="text-[1.0667em] font-semibold">{label}</h3>,
  h3: ({ children: label }) => <h4 className="font-semibold">{label}</h4>,
  ul: ({ children: items, className: kind }) => (
    // a list of ticks needs no bullets next to the boxes
    <ul
      className={cn(
        "space-y-1",
        kind?.includes("contains-task-list") ? "list-none" : "list-disc pl-5",
      )}
    >
      {items}
    </ul>
  ),
  ol: ({ children: items }) => <ol className="list-decimal space-y-1 pl-5">{items}</ol>,
  code: ({ children: code, className: language }) =>
    language ? (
      <code className="font-mono text-[0.8667em]">{code}</code>
    ) : (
      <code className="bg-surface-warm rounded-small px-1.5 py-0.5 font-mono text-[0.8667em]">
        {code}
      </code>
    ),
  pre: ({ children: block }) => <CodeBlock>{block}</CodeBlock>,
  blockquote: ({ children: quote }) => (
    <blockquote className="border-border-strong text-muted-foreground border-l-2 pl-3">
      {quote}
    </blockquote>
  ),
  table: ({ children: table }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[0.9333em]">{table}</table>
    </div>
  ),
  th: ({ children: cell }) => (
    <th className="border-border border-b px-2 py-1.5 text-left font-semibold">{cell}</th>
  ),
  td: ({ children: cell }) => <td className="border-border border-b px-2 py-1.5">{cell}</td>,
};

const PLUGINS = [remarkGfm];

// a growing answer changes its last block only, the ones above are not parsed again
const Block = memo(function Block({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={PLUGINS} skipHtml components={COMPONENTS}>
      {children}
    </ReactMarkdown>
  );
});

/** no raw HTML and no images, a model's text can carry what a stranger wrote */
function MarkdownText({
  children,
  className,
  breaks = false,
}: {
  children: string;
  className?: string;
  /** text typed by the owner: a single line break stays a line break */
  breaks?: boolean;
}) {
  return (
    <div
      className={cn(
        "text-[15px] leading-relaxed [&>*+*]:mt-3",
        breaks && "[&_p]:whitespace-pre-line",
        className,
      )}
    >
      {markdownBlocks(children).map((block, at) => (
        // blocks only ever join at the end, so their place names them
        // eslint-disable-next-line react/no-array-index-key
        <Block key={at}>{block}</Block>
      ))}
    </div>
  );
}

// parsing is the costly part, and a chat renders again on every chunk of a stream
export const Markdown = memo(MarkdownText);
