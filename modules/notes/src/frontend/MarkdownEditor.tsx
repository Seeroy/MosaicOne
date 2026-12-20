import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { Button } from "@mosaic/ui/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@mosaic/ui/components/ui/tabs";
import {
  CheckSquare,
  Code,
  Eye,
  type Icon,
  LinkSimple,
  ListBullets,
  PencilSimple,
  Quotes,
  TextB,
  TextH,
  TextItalic,
} from "@phosphor-icons/react";
import { useRef } from "react";
import { applyFormat, type Format, FORMATS } from "./format.ts";
import type { Strings } from "./strings.ts";

const ICONS: Record<Format, Icon> = {
  bold: TextB,
  italic: TextItalic,
  heading: TextH,
  list: ListBullets,
  check: CheckSquare,
  quote: Quotes,
  link: LinkSimple,
  code: Code,
};

/** The text of a note: written as Markdown, kept as it was typed, shown formatted on the second tab */
export function MarkdownEditor({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  t: Strings;
}) {
  const field = useRef<HTMLTextAreaElement>(null);

  const format = (kind: Format): void => {
    const element = field.current;
    if (!element) return;
    const next = applyFormat(
      { text: value, start: element.selectionStart, end: element.selectionEnd },
      kind,
    );
    onChange(next.text);
    // after React has written the new value into the field
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(next.start, next.end);
    });
  };

  return (
    <Tabs defaultValue="write" className="min-h-0 flex-1 gap-2">
      <TabsList className="shrink-0 self-start">
        <TabsTrigger value="write" icon={PencilSimple}>
          {t.markdown.write}
        </TabsTrigger>
        <TabsTrigger value="read" icon={Eye}>
          {t.markdown.read}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="write" className="flex min-h-0 flex-1 flex-col gap-2">
        <div
          role="toolbar"
          aria-label={t.markdown.toolbar}
          className="border-border flex shrink-0 gap-0.5 overflow-x-auto border-b pb-1.5"
        >
          {FORMATS.map((kind) => {
            const Glyph = ICONS[kind];
            return (
              <Button
                key={kind}
                variant="ghost"
                size="icon-sm"
                aria-label={t.markdown[kind]}
                title={t.markdown[kind]}
                onClick={() => format(kind)}
              >
                <Glyph weight="regular" aria-hidden="true" />
              </Button>
            );
          })}
        </div>
        <textarea
          ref={field}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t.bodyPlaceholder}
          aria-label={t.bodyPlaceholder}
          className="placeholder:text-meta min-h-40 w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed outline-none sm:field-sizing-content sm:max-h-[46dvh] sm:min-h-60"
        />
      </TabsContent>
      <TabsContent value="read" className="min-h-60 flex-1">
        {value.trim() === "" ? (
          <p className="text-muted-foreground text-sm">{t.markdown.nothing}</p>
        ) : (
          <Markdown breaks>{value}</Markdown>
        )}
      </TabsContent>
    </Tabs>
  );
}
