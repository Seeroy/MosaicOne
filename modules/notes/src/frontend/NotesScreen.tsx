import { type ScreenProps, useNavigate } from "@mosaic/sdk/frontend";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { Icon } from "@mosaic/ui/components/icon";
import { masonryCard } from "@mosaic/ui/components/masonry";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { SearchField } from "@mosaic/ui/components/search-field";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import {
  Archive,
  Note as NoteIcon,
  Plus,
  PushPin,
  ShareNetwork,
  Tag,
  UploadSimple,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { ImportFlow } from "./ImportFlow.tsx";
import { NoteDialog } from "./NoteDialog.tsx";
import type { NoteSummary } from "./notes-api.ts";
import { NoteWall } from "./NoteWall.tsx";
import { addressOf, type Shelf, shelfOf } from "./shelves.ts";
import { strings } from "./strings.ts";
import { TagFilter } from "./TagFilter.tsx";
import { useNotes } from "./useNotes.ts";
import { useSharedNotes } from "./useShared.ts";
import { useNoteWindow } from "./useNoteWindow.ts";

/** the list is the module's own data, nothing of it is kept in the hub */
export function NotesScreen({ path = "/", params }: Partial<ScreenProps>) {
  const t = useMemo(() => strings(), []);
  // every shelf has its own address, so the navigation of the hub can lead to it
  const shelf = shelfOf(path);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const archived = shelf === "archived";
  const { notes, loading, failed, load, change, shelve } = useNotes(archived, query, t);
  const shared = useSharedNotes();
  const noteWindow = useNoteWindow(addressOf(shelf), params?.["id"]);

  const tags = [...new Set(notes.flatMap((note) => note.tags))].toSorted((a, b) =>
    a.localeCompare(b),
  );
  // a tag that left the shelf with its last note filters nothing
  const chosen = tag !== null && tags.includes(tag) ? tag : null;
  const filed = chosen === null ? notes : notes.filter((note) => note.tags.includes(chosen));
  const pinned = filed.filter((note) => note.pinned);
  const others = shelf === "pinned" ? [] : filed.filter((note) => !note.pinned);
  // the shelf of tags is an index until a tag is picked or something is searched for
  const indexOnly = shelf === "tags" && chosen === null && query.trim() === "";
  const count = indexOnly ? tags.length : pinned.length + others.length;
  const wall = (items: readonly NoteSummary[], label: string) => (
    <NoteWall
      notes={items}
      label={label}
      t={t}
      onOpen={(note) => noteWindow.open(note.id)}
      onPin={(note) => void change(note.id, { pinned: !note.pinned })}
      onShelve={(note) => void shelve(note)}
    />
  );

  return (
    <Page>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <div className="flex gap-2" data-tour="notes.add">
            <Button variant="outline" onClick={() => setImporting(true)}>
              <UploadSimple weight="bold" aria-hidden="true" />
              {t.import.button}
            </Button>
            <Button variant="primary" onClick={noteWindow.compose}>
              <Plus weight="bold" aria-hidden="true" />
              {t.new}
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchField value={query} onChange={setQuery} label={t.search} className="basis-60" />
        <Segmented<Shelf>
          label={t.shelf}
          value={shelf}
          onChange={(next) => navigate(addressOf(next))}
          options={[
            { value: "all", label: t.all, icon: NoteIcon },
            { value: "pinned", label: t.pinnedNotes, icon: PushPin },
            { value: "tags", label: t.tags, icon: Tag },
            { value: "archived", label: t.archived, icon: Archive },
          ]}
        />
        {shared.data && shared.data.notes.length > 0 && (
          <Button variant="secondary" onClick={() => navigate("/m/notes/shared")}>
            <ShareNetwork weight="bold" aria-hidden="true" />
            {t.sharedTab}
            <span className="text-muted-foreground font-mono text-[11px]">
              {shared.data.notes.length}
            </span>
          </Button>
        )}
      </div>
      {tags.length > 0 && (
        <TagFilter
          label={t.tags}
          tags={tags.map((name) => ({
            name,
            notes: notes.filter((note) => note.tags.includes(name)).length,
          }))}
          chosen={chosen}
          counted={shelf === "tags"}
          onChoose={setTag}
        />
      )}
      {!archived && (
        <button
          type="button"
          onClick={noteWindow.compose}
          className={`${masonryCard} text-muted-foreground flex-row items-center justify-between text-[15px]`}
        >
          {t.capture}
          <Plus weight="bold" className="text-accent-text size-4" aria-hidden="true" />
        </button>
      )}

      {failed && (
        <ErrorNotice
          title={t.loadFailed}
          explanation={t.loadFailedWhy}
          action={t.reload}
          onAction={() => void load()}
        />
      )}
      {noteWindow.missing && !failed && (
        <p role="alert" className="text-danger text-sm">
          {t.notFound}
        </p>
      )}
      {!loading && !failed && count === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-sm">
          <Icon name="note" className="text-meta size-8" />
          <p className="text-foreground font-medium">{indexOnly ? t.noTags : t.empty}</p>
          <p>{indexOnly ? t.noTagsHint : t.emptyHint}</p>
        </div>
      )}
      {indexOnly && tags.length > 0 && <p className="text-muted-foreground text-sm">{t.pickTag}</p>}
      {!indexOnly && pinned.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-muted-foreground text-[13px] font-medium">{t.pinnedNotes}</h2>
          {wall(pinned, t.pinnedNotes)}
        </section>
      )}
      {!indexOnly && others.length > 0 && (
        <section className="flex flex-col gap-3">
          {pinned.length > 0 && (
            <h2 className="text-muted-foreground text-[13px] font-medium">{t.otherNotes}</h2>
          )}
          {wall(others, pinned.length > 0 ? t.otherNotes : t.title)}
        </section>
      )}

      <NoteDialog
        note={noteWindow.editing}
        onClose={noteWindow.close}
        onChanged={() => void load()}
      />
      <Dialog open={importing} onOpenChange={setImporting}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
          <DialogTitle>{t.import.title}</DialogTitle>
          <ImportFlow onImported={() => void load()} />
        </DialogContent>
      </Dialog>
    </Page>
  );
}
