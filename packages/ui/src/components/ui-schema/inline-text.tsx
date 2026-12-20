import type { ReactNode } from "react";

// a safe Markdown subset with no links, images or HTML, the text may come from a stranger
const TOKEN = /\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|_([^_]+)_/g;

function inline(line: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of line.matchAll(TOKEN)) {
    const start = match.index;
    if (start > last) out.push(line.slice(last, start));
    const key = `${keyPrefix}-${index++}`;
    if (match[1] !== undefined) out.push(<strong key={key}>{match[1]}</strong>);
    else if (match[2] !== undefined)
      out.push(
        <code key={key} className="bg-surface-warm rounded-small px-1 py-0.5 font-mono text-[13px]">
          {match[2]}
        </code>,
      );
    else out.push(<em key={key}>{match[3] ?? match[4]}</em>);
    last = start + match[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export function InlineText({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-2 text-[14px] leading-relaxed">
      {paragraphs.map((paragraph, p) => (
        // paragraphs of one text node never reorder
        // oxlint-disable-next-line react/no-array-index-key
        <p key={p}>
          {paragraph.split("\n").map((line, l) => (
            // oxlint-disable-next-line react/no-array-index-key
            <span key={l} className="block">
              {inline(line, `${p}-${l}`)}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
