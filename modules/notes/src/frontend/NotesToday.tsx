import { useAction, useModuleApi, useModuleQueryKey, useNavigate } from "@mosaic/sdk/frontend";
import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Input } from "@mosaic/ui/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { NoteDialog } from "./NoteDialog.tsx";
import { type Note, NoteListSchema, NoteSchema, type NoteSummary } from "./notes-api.ts";
import { strings } from "./strings.ts";

const SHOWN_PINNED = 4;
const SHOWN_RECENT = 2;
const TITLE_LENGTH = 80;

/** A thought as it was typed: a long one keeps its whole text in the body and lends its start to the title */
const captured = (text: string): { title: string; body?: string } =>
  text.length <= TITLE_LENGTH
    ? { title: text }
    : { title: `${text.slice(0, TITLE_LENGTH - 3)}...`, body: text };

const pick = (notes: readonly NoteSummary[]): NoteSummary[] => [
  ...notes.filter((note) => note.pinned).slice(0, SHOWN_PINNED),
  ...notes.filter((note) => !note.pinned).slice(0, SHOWN_RECENT),
];

export function NotesToday() {
  const t = strings();
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const navigate = useNavigate();
  const action = useAction();
  const [text, setText] = useState("");
  const [opened, setOpened] = useState<Note | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const list = useQuery({
    queryKey: key("today"),
    queryFn: () => api.get("/notes", NoteListSchema, { archived: "false" }),
  });
  const shown = pick(list.data?.notes ?? []);

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const thought = text.trim();
    if (thought === "") return;
    const outcome = await action.run({ tool: "notes.create", input: captured(thought) });
    if (outcome.status !== "done") return;
    setText("");
    await list.refetch();
  };

  const open = async (id: string): Promise<void> => {
    try {
      setOpened(await api.get("/note", NoteSchema, { id }));
      setOpenFailed(false);
    } catch {
      setOpenFailed(true);
    }
  };

  return (
    <Card className="gap-2 p-3">
      <form onSubmit={(event) => void save(event)} className="flex items-center gap-2">
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t.today.capturePlaceholder}
          aria-label={t.today.capture}
          maxLength={2000}
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={text.trim() === ""}
          loading={action.busy}
        >
          <Icon name="plus" />
          {t.today.add}
        </Button>
      </form>
      {(list.isError || openFailed) && (
        <p role="alert" className="text-danger text-sm">
          {t.today.failed}
        </p>
      )}
      {list.isPending && (
        <div className="bg-track h-8 animate-pulse rounded-control motion-reduce:animate-none" />
      )}
      {shown.length > 0 && (
        <ul className="flex flex-col">
          {shown.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                onClick={() => void open(note.id)}
                className="hover:bg-surface-warm focus-visible:ring-ring rounded-control flex w-full min-w-0 items-center gap-2 px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
              >
                <Icon
                  name={note.pinned ? "push-pin" : "note"}
                  className={note.pinned ? "text-accent-text" : "text-meta"}
                />
                <span className="truncate font-medium">{note.title || t.untitled}</span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                  {note.snippet}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.isSuccess && shown.length === 0 && (
        <p className="text-muted-foreground px-2 py-1 text-sm">{t.today.empty}</p>
      )}
      <Button variant="ghost" size="sm" className="self-start" onClick={() => navigate("/m/notes")}>
        <Icon name="arrow-right" />
        {t.today.all}
      </Button>
      <NoteDialog
        note={opened}
        onClose={() => setOpened(null)}
        onChanged={() => void list.refetch()}
      />
    </Card>
  );
}
