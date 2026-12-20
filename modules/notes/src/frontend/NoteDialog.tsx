import { useLastOpened } from "@mosaic/sdk/frontend";
import { NoteForm } from "./NoteForm.tsx";
import type { Note } from "./notes-api.ts";

/** What the window is open on: a stored note, or one that does not exist until it is saved */
export type Editing = Note | "new";

/** One note over the page it was opened from; `onChanged` runs after anything was written */
export function NoteDialog({
  note,
  onClose,
  onChanged,
}: {
  note: Editing | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const shown = useLastOpened(note);
  if (!shown) return null;
  return (
    <NoteForm
      key={shown.opening}
      open={note !== null}
      note={shown.value === "new" ? null : shown.value}
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}
