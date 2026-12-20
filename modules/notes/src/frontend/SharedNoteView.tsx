import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { when } from "./notes-api.ts";
import type { SharedNote } from "./shared-api.ts";
import type { Strings } from "./strings.ts";

/** A shared note the user may only read */
export function SharedNoteView({
  note,
  t,
  onClose,
}: {
  note: SharedNote;
  t: Strings;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[85dvh] flex-col gap-3 overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          {note.title || t.untitled}
        </DialogTitle>
        <p className="text-meta -mt-2 font-mono text-[11px]">
          {t.sharedFrom.replace("{name}", note.owner)} · {when(note.updatedAt)}
        </p>
        <NoteBox>{t.sharedReadOnly.replace("{name}", note.owner)}</NoteBox>
        {note.body.trim() !== "" && <Markdown breaks>{note.body}</Markdown>}
      </DialogContent>
    </Dialog>
  );
}
