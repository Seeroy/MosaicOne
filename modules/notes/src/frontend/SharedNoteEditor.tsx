import { useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { ShareNetwork } from "@phosphor-icons/react";
import { useState } from "react";
import { MarkdownEditor } from "./MarkdownEditor.tsx";
import { when } from "./notes-api.ts";
import { type SharedNote, SharedNoteSchema } from "./shared-api.ts";
import type { Strings } from "./strings.ts";

/** A shared note the user may change: the title and the text, nothing else of it */
export function SharedNoteEditor({
  note,
  t,
  onClose,
  onChanged,
}: {
  note: SharedNote;
  t: Strings;
  onClose: () => void;
  onChanged: () => void;
}) {
  const api = useModuleApi();
  const toast = useToast();
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [saving, setSaving] = useState(false);
  const dirty = title !== note.title || body !== note.body;

  const save = async (): Promise<void> => {
    if (title.trim() === "") return;
    setSaving(true);
    try {
      await api.send("PATCH", "/shared/note", SharedNoteSchema, {
        query: { id: note.id },
        body: { title: title.trim(), body },
      });
      onChanged();
      onClose();
      toast.show(t.saved);
    } catch (error: unknown) {
      toast.fail(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <EditorDialog
      grows
      open
      name={title}
      onClose={onClose}
      mark={
        <EditorMark>
          <ShareNetwork weight="duotone" />
        </EditorMark>
      }
      label={t.sharedMark}
      dirty={dirty}
      saving={saving}
      canSave={title.trim() !== ""}
      onSave={() => void save()}
    >
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t.titlePlaceholder}
        aria-label={t.titlePlaceholder}
        maxLength={200}
        className={editorTitle}
      />
      <p className="text-meta -mt-2 font-mono text-[11px]">
        {t.sharedFrom.replace("{name}", note.owner)} · {when(note.updatedAt)}
      </p>
      <NoteBox>{t.sharedCanEdit.replace("{name}", note.owner)}</NoteBox>
      <MarkdownEditor value={body} onChange={setBody} t={t} />
    </EditorDialog>
  );
}
