import { Masonry, MasonryItem } from "@mosaic/ui/components/masonry";
import { NoteCard } from "./NoteCard.tsx";
import type { NoteSummary } from "./notes-api.ts";
import type { Strings } from "./strings.ts";

export function NoteWall({
  notes,
  label,
  t,
  onOpen,
  onPin,
  onShelve,
}: {
  notes: readonly NoteSummary[];
  label: string;
  t: Strings;
  onOpen: (note: NoteSummary) => void;
  onPin: (note: NoteSummary) => void;
  onShelve: (note: NoteSummary) => void;
}) {
  return (
    <Masonry aria-label={label}>
      {notes.map((note) => (
        <MasonryItem key={note.id}>
          <NoteCard
            note={note}
            t={t}
            onOpen={() => onOpen(note)}
            onPin={() => onPin(note)}
            onShelve={() => onShelve(note)}
          />
        </MasonryItem>
      ))}
    </Masonry>
  );
}
