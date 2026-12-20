import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { useNavigate } from "@mosaic/sdk/frontend";
import { ArrowLeft, ShareNetwork } from "@phosphor-icons/react";
import { useState } from "react";
import { SharedAddForm } from "./SharedAddForm.tsx";
import { SharedListCard } from "./SharedListCard.tsx";
import { SharedTaskDialog } from "./SharedTaskDialog.tsx";
import { SharedTaskRow } from "./SharedTaskRow.tsx";
import { strings } from "./strings.ts";
import { localToday } from "./tasks-api.ts";
import { useSharedChanges } from "./useSharedChanges.ts";
import { useSharedList, useSharedLists } from "./useShared.ts";

const SHARED = "/m/tasks/shared";

/** What others opened to the user: their lists, and inside one its tasks, only to read */
export function SharedScreen({ id }: { id: string | undefined }) {
  const t = strings();
  const navigate = useNavigate();
  const lists = useSharedLists();
  const one = useSharedList(id);
  const all = lists.data?.lists ?? [];
  const today = localToday();
  const changes = useSharedChanges(id ?? "");
  const [opened, setOpened] = useState<string | null>(null);

  if (id !== undefined) {
    const list = one.data;
    return (
      <Page>
        <PageHeader
          title={list?.name ?? t.sharedTitle}
          subtitle={list ? t.sharedOwner.replace("{name}", list.owner) : t.sharedSubtitle}
          actions={
            <Button variant="ghost" onClick={() => navigate(SHARED)}>
              <ArrowLeft weight="bold" aria-hidden="true" />
              {t.sharedBack}
            </Button>
          }
        />
        {one.isError && (
          <ErrorNotice
            title={t.sharedLoadFailed}
            explanation={t.loadFailedWhy}
            action={t.retry}
            onAction={() => void one.refetch()}
          />
        )}
        {list === null && <NoteBox tone="warn">{t.sharedGone}</NoteBox>}
        {list && (
          <>
            <NoteBox>
              {(list.level === "write" ? t.sharedEditable : t.sharedReadOnly).replace(
                "{name}",
                list.owner,
              )}
            </NoteBox>
            {list.level === "write" && <SharedAddForm t={t} onAdd={changes.add} />}
            {list.tasks.length === 0 ? (
              <Card className="items-center gap-1 px-6 py-10 text-center text-sm">
                <p className="font-medium">{t.sharedNoTasks}</p>
              </Card>
            ) : (
              <Card className="p-1.5">
                <ul aria-label={list.name} className="divide-border flex flex-col divide-y">
                  {list.tasks.map((task) => (
                    <SharedTaskRow
                      key={task.id}
                      task={task}
                      today={today}
                      t={t}
                      editor={
                        list.level === "write"
                          ? {
                              onTick: (row) => void changes.patch(row.id, { done: !row.done }),
                              onOpen: (row) => setOpened(row.id),
                            }
                          : undefined
                      }
                    />
                  ))}
                </ul>
              </Card>
            )}
            {list.level === "write" &&
              list.tasks
                .filter((task) => task.id === opened)
                .map((task) => (
                  <SharedTaskDialog
                    key={task.id}
                    task={task}
                    owner={list.owner}
                    t={t}
                    onClose={() => setOpened(null)}
                    onSave={async (taskId, patch) => (await changes.patch(taskId, patch)) !== null}
                    onDelete={changes.remove}
                  />
                ))}
          </>
        )}
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader title={t.sharedTitle} subtitle={t.sharedSubtitle} />
      {lists.isError && (
        <ErrorNotice
          title={t.sharedLoadFailed}
          explanation={t.loadFailedWhy}
          action={t.retry}
          onAction={() => void lists.refetch()}
        />
      )}
      {lists.isSuccess && all.length === 0 && (
        <Card className="items-center gap-1 px-6 py-10 text-center text-sm">
          <ShareNetwork weight="duotone" className="text-accent-text size-8" aria-hidden="true" />
          <p className="font-medium">{t.sharedEmpty}</p>
        </Card>
      )}
      <ul className="flex flex-col gap-2">
        {all.map((list) => (
          <li key={list.id}>
            <SharedListCard list={list} t={t} onOpen={() => navigate(`${SHARED}/${list.id}`)} />
          </li>
        ))}
      </ul>
    </Page>
  );
}
