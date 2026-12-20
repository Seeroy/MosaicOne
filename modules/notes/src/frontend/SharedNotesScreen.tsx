import { type ScreenProps, useLinkedItem, useNavigate } from "@mosaic/sdk/frontend";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { Masonry, MasonryItem } from "@mosaic/ui/components/masonry";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ArrowLeft, ShareNetwork } from "@phosphor-icons/react";
import { SharedNoteCard } from "./SharedNoteCard.tsx";
import { SharedNoteEditor } from "./SharedNoteEditor.tsx";
import { SharedNoteView } from "./SharedNoteView.tsx";
import { strings } from "./strings.ts";
import { useSharedNote, useSharedNotes } from "./useShared.ts";

const SHARED = "/m/notes/shared";

/** What others opened to the user: their notes, each over the page with its owner named */
export function SharedNotesScreen({ params }: Partial<ScreenProps>) {
  const t = strings();
  const navigate = useNavigate();
  const notes = useSharedNotes();
  const item = useLinkedItem(SHARED, params?.["id"]);
  const open = useSharedNote(item.id);
  const all = notes.data?.notes ?? [];
  const refresh = (): void => {
    void notes.refetch();
    void open.refetch();
  };

  return (
    <Page>
      <PageHeader
        title={t.sharedTitle}
        subtitle={t.sharedSubtitle}
        actions={
          <Button variant="ghost" onClick={() => navigate("/m/notes")}>
            <ArrowLeft weight="bold" aria-hidden="true" />
            {t.sharedBack}
          </Button>
        }
      />
      {notes.isError && (
        <ErrorNotice
          title={t.sharedLoadFailed}
          explanation={t.loadFailedWhy}
          action={t.reload}
          onAction={() => void notes.refetch()}
        />
      )}
      {notes.isSuccess && all.length === 0 && item.id === undefined && (
        <Card className="items-center gap-1 px-6 py-10 text-center text-sm">
          <ShareNetwork weight="duotone" className="text-accent-text size-8" aria-hidden="true" />
          <p className="font-medium">{t.sharedEmpty}</p>
        </Card>
      )}
      {all.length > 0 && (
        <Masonry aria-label={t.sharedTitle}>
          {all.map((note) => (
            <MasonryItem key={note.id}>
              <SharedNoteCard note={note} t={t} onOpen={() => item.open(note.id)} />
            </MasonryItem>
          ))}
        </Masonry>
      )}
      {open.data === null && <NoteBox tone="warn">{t.sharedGone}</NoteBox>}
      {open.isError && (
        <ErrorNotice
          title={t.sharedLoadFailed}
          explanation={t.loadFailedWhy}
          action={t.reload}
          onAction={() => void open.refetch()}
        />
      )}
      {open.data && open.data.level === "write" && (
        <SharedNoteEditor
          key={open.data.id}
          note={open.data}
          t={t}
          onClose={item.close}
          onChanged={refresh}
        />
      )}
      {open.data && open.data.level === "read" && (
        <SharedNoteView note={open.data} t={t} onClose={item.close} />
      )}
    </Page>
  );
}
