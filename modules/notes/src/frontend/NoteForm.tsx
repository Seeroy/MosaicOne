import { RelatedRecords, ShareButton, useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { Button } from "@mosaic/ui/components/ui/button";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { confirmDialog } from "@mosaic/ui/modals";
import { Archive, ArrowCounterClockwise, NotePencil, PushPin, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { MarkdownEditor } from "./MarkdownEditor.tsx";
import { NoteAttachments } from "./NoteAttachments.tsx";
import { NoteSourceLink } from "./NoteSourceLink.tsx";
import { DeletedSchema, type Note, NoteSchema, titleOf, when } from "./notes-api.ts";
import { strings } from "./strings.ts";
import { TagsField } from "./TagsField.tsx";

export function NoteForm({
  open,
  note,
  onClose,
  onChanged,
}: {
  open: boolean;
  note: Note | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = strings();
  const api = useModuleApi();
  const toast = useToast();
  const [title, setTitle] = useState(note && note.title !== t.untitled ? note.title : "");
  const [body, setBody] = useState(note?.body ?? "");
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [tags, setTags] = useState<string[]>(note?.tags ?? []);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const dirty =
    title !== (note && note.title !== t.untitled ? note.title : "") ||
    body !== (note?.body ?? "") ||
    pinned !== (note?.pinned ?? false) ||
    tags.join() !== (note?.tags ?? []).join();

  const write = async (job: () => Promise<unknown>): Promise<boolean> => {
    setSaving(true);
    try {
      await job();
      onChanged();
      onClose();
      return true;
    } catch (error: unknown) {
      toast.fail(error);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const fields = () => ({ title: titleOf(title, body) || t.untitled, body, pinned, tags });

  const save = (): void => {
    if (title.trim() === "" && body.trim() === "") {
      setFailure(t.blank);
      return;
    }
    void write(() =>
      note
        ? api.send("PATCH", "/note", NoteSchema, { query: { id: note.id }, body: fields() })
        : api.send("POST", "/notes", NoteSchema, { body: fields() }),
    ).then((done) => done && toast.show(t.saved));
  };

  // what was typed goes along, so putting a note away never loses a word
  const shelve = async (stored: Note): Promise<void> => {
    const to = (archived: boolean) =>
      api.send("PATCH", "/note", NoteSchema, { query: { id: stored.id }, body: { archived } });
    const done = await write(() =>
      api.send("PATCH", "/note", NoteSchema, {
        query: { id: stored.id },
        body: { ...(dirty && fields()), archived: !stored.archived },
      }),
    );
    if (done)
      toast.show(stored.archived ? t.restored : t.shelved, {
        undo: () => void to(stored.archived).then(onChanged),
      });
  };

  const remove = async (stored: Note): Promise<void> => {
    const sure = await confirmDialog({
      title: t.confirmDelete,
      description: t.confirmDeleteText,
      confirmLabel: t.delete,
      destructive: true,
    });
    if (!sure) return;
    const done = await write(() =>
      api.send("DELETE", "/note", DeletedSchema, { query: { id: stored.id } }),
    );
    if (done) toast.show(t.deleted);
  };

  return (
    <EditorDialog
      grows
      open={open}
      name={title}
      onClose={onClose}
      mark={
        <EditorMark>
          <NotePencil weight="duotone" />
        </EditorMark>
      }
      label={note ? t.note : t.new}
      dirty={dirty}
      saving={saving}
      onSave={save}
      actions={
        note && (
          <>
            <Tooltip content={note.archived ? t.restore : t.archive}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={note.archived ? t.restore : t.archive}
                onClick={() => void shelve(note)}
              >
                {note.archived ? <ArrowCounterClockwise /> : <Archive />}
              </Button>
            </Tooltip>
            <Tooltip content={t.delete}>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.delete}
                onClick={() => void remove(note)}
              >
                <Trash />
              </Button>
            </Tooltip>
            <ShareButton kind="note" id={note.id} title={note.title || t.untitled} writable />
          </>
        )
      }
    >
      <input
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          setFailure(null);
        }}
        placeholder={t.titlePlaceholder}
        aria-label={t.titlePlaceholder}
        maxLength={200}
        className={editorTitle}
      />
      {note && <p className="text-meta -mt-2 font-mono text-[11px]">{when(note.updatedAt)}</p>}
      <MarkdownEditor
        value={body}
        onChange={(next) => {
          setBody(next);
          setFailure(null);
        }}
        t={t}
      />
      <TagsField tags={tags} onChange={setTags} t={t} />
      {note && <NoteSourceLink noteId={note.id} dirty={dirty} t={t} />}
      {note && <NoteAttachments noteId={note.id} t={t} />}
      <label className="border-border rounded-control flex min-h-10 shrink-0 cursor-pointer items-center gap-2 self-start border px-3 text-[13px] pointer-coarse:min-h-11">
        <PushPin weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
        {t.pin}
        <Switch checked={pinned} onCheckedChange={setPinned} />
      </label>
      {failure && (
        <p role="alert" className="text-danger text-sm">
          {failure}
        </p>
      )}
      {note && <RelatedRecords entity="note" id={note.id} />}
    </EditorDialog>
  );
}
