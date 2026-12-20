import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { masonryCard } from "@mosaic/ui/components/masonry";
import { ShareNetwork } from "@phosphor-icons/react";
import { when } from "./notes-api.ts";
import type { SharedNoteSummary } from "./shared-api.ts";
import type { Strings } from "./strings.ts";

/** A card of a note somebody shared, marked with its owner; the whole of it opens the note */
export function SharedNoteCard({
  note,
  t,
  onOpen,
}: {
  note: SharedNoteSummary;
  t: Strings;
  onOpen: () => void;
}) {
  const title = note.title || t.untitled;
  return (
    <article className={`${masonryCard} hover:border-border-strong relative`}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={title}
        className="focus-visible:ring-ring rounded-card absolute inset-0 cursor-pointer outline-none focus-visible:ring-2"
      />
      <div className="pointer-events-none relative flex min-w-0 items-center gap-2">
        <span className="text-meta flex-1 font-mono text-[11px]">{when(note.updatedAt)}</span>
        <ShareNetwork
          weight="duotone"
          className="text-accent-text size-4"
          aria-label={t.sharedMark}
        />
      </div>
      <h3 className="pointer-events-none relative text-base font-semibold break-words">{title}</h3>
      {note.snippet !== "" && (
        <div
          inert
          className="text-muted-foreground pointer-events-none relative max-h-40 overflow-hidden break-words"
        >
          <Markdown breaks className="text-[13px]">
            {note.snippet}
          </Markdown>
        </div>
      )}
      <p className="text-muted-foreground pointer-events-none relative text-[12px]">
        {t.sharedFrom.replace("{name}", note.owner)}
      </p>
    </article>
  );
}
