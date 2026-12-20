import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { masonryCard } from "@mosaic/ui/components/masonry";
import { Button, buttonVariants } from "@mosaic/ui/components/ui/button";
import { Archive, ArrowCounterClockwise, PushPin } from "@phosphor-icons/react";
import { type NoteSummary, when } from "./notes-api.ts";
import type { Strings } from "./strings.ts";
import { Toggle } from "@mosaic/ui/components/ui/toggle";
import { cn } from "@mosaic/ui/lib/utils";

/** A card of the wall: the whole of it opens the note, the two buttons on it act without opening */
export function NoteCard({
  note,
  t,
  onOpen,
  onPin,
  onShelve,
}: {
  note: NoteSummary;
  t: Strings;
  onOpen: () => void;
  onPin: () => void;
  onShelve: () => void;
}) {
  const title = note.title || t.untitled;
  const text = note.preview ?? note.snippet;
  return (
    <article
      data-grow={`note-${note.id}`}
      className={`${masonryCard} hover:border-border-strong relative`}
    >
      {/* under the content: a button cannot hold the links and ticks of the text */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={title}
        className="focus-visible:ring-ring rounded-card absolute inset-0 cursor-pointer outline-none focus-visible:ring-2"
      />
      <div className="pointer-events-none relative flex min-w-0 items-center gap-2">
        <span className="text-meta flex-1 font-mono text-[11px]">{when(note.updatedAt)}</span>
        <Toggle
          pressed={note.pinned}
          aria-label={`${note.pinned ? t.unpin : t.pin}: ${title}`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "pointer-events-auto -my-1.5 -mr-1.5",
            note.pinned && "text-accent-text",
          )}
          onPressedChange={onPin}
        >
          <PushPin weight={note.pinned ? "fill" : "regular"} />
        </Toggle>
      </div>
      <h3 className="pointer-events-none relative text-base font-semibold break-words">{title}</h3>
      {text !== "" && (
        // the text is a picture of the note here: nothing in it can be pressed or reached by Tab
        <div
          inert
          className="text-muted-foreground pointer-events-none relative max-h-52 overflow-hidden [mask-image:linear-gradient(to_bottom,black_11rem,transparent_13rem)] break-words"
        >
          <Markdown breaks className="text-[13px]">
            {text}
          </Markdown>
        </div>
      )}
      <div className="pointer-events-none relative flex items-end justify-between gap-2">
        <ul className="flex min-w-0 flex-wrap gap-1">
          {note.tags.map((tag) => (
            <li
              key={tag}
              className="bg-surface-warm text-muted-foreground rounded-full px-2 py-0.5 text-[11px]"
            >
              {tag}
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${note.archived ? t.restore : t.archive}: ${title}`}
          title={note.archived ? t.restore : t.archive}
          className="pointer-events-auto -mr-1.5 -mb-1.5"
          onClick={onShelve}
        >
          {note.archived ? <ArrowCounterClockwise /> : <Archive />}
        </Button>
      </div>
    </article>
  );
}
