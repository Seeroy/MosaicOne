import { type ScreenProps, ShareButton, useNavigate } from "@mosaic/sdk/frontend";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { SearchField } from "@mosaic/ui/components/search-field";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { CheckCircle, Kanban, Plus, ShareNetwork, Sun, Tray } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Board } from "./Board.tsx";
import { FocusCard } from "./FocusCard.tsx";
import { GoalsCard } from "./GoalsCard.tsx";
import { ListFilter } from "./ListFilter.tsx";
import { PlanStrip } from "./PlanStrip.tsx";
import { QuickAdd } from "./QuickAdd.tsx";
import { strings } from "./strings.ts";
import { addressOf, type Tab, tabOf } from "./tabs.ts";
import { useSharedLists } from "./useShared.ts";
import { groupsOf } from "./task-groups.ts";
import { TaskDialog } from "./TaskDialog.tsx";
import { TaskGroup } from "./TaskGroup.tsx";
import { localToday, type Task } from "./tasks-api.ts";
import { useSettled } from "./useSettled.ts";
import { useTaskWindow } from "./useTaskWindow.ts";
import { useTaskChanges, useTaskList } from "./useTasks.ts";

const SEARCH_DELAY_MS = 250;

const counted = (label: string, count: number | undefined): string =>
  count ? `${label} ${count}` : label;

/** Today first: what is due now and what slipped; then everything, the board and what is done */
export function TasksScreen({ path = "/", params }: Partial<ScreenProps>) {
  const t = useMemo(() => strings(), []);
  const { change } = useTaskChanges();
  // every tab has its own address, so the navigation of the hub can lead to it
  const route = tabOf(path);
  // the shared lists have a screen of their own, this one is only drawn for the rest
  const tab = route === "shared" ? "today" : route;
  const shared = useSharedLists();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const taskWindow = useTaskWindow(addressOf(tab), params?.["id"]);
  const settled = useSettled(query.trim(), SEARCH_DELAY_MS);
  const list = useTaskList(tab === "board" ? "open" : tab, settled);
  const today = localToday();
  const lists = list.data?.lists ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  // a list that has gone stops filtering
  const inList = lists.some((item) => item.id === chosen) ? chosen : null;
  const tasks = (list.data?.tasks ?? []).filter(
    (task) => inList === null || task.listId === inList,
  );

  const toggle = (task: Task): void => {
    void change(
      task.id,
      { done: !task.done },
      { done: task.done },
      task.done ? t.reopened : task.repeat === null ? t.completed : t.completedRepeat,
    );
  };

  return (
    <Page className={tab === "board" ? "h-full max-w-none" : ""}>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <Button variant="primary" onClick={() => taskWindow.open("new")}>
            <Plus weight="bold" aria-hidden="true" />
            {t.newTask}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Tab>
          label={t.title}
          value={tab}
          onChange={(next) => navigate(addressOf(next))}
          options={[
            { value: "today", label: counted(t.today, list.data?.counts.today), icon: Sun },
            { value: "open", label: counted(t.open, list.data?.counts.open), icon: Tray },
            { value: "board", label: t.board, icon: Kanban },
            { value: "done", label: t.done, icon: CheckCircle },
            ...(shared.data && shared.data.lists.length > 0
              ? [{ value: "shared" as const, label: t.sharedTab, icon: ShareNetwork }]
              : []),
          ]}
        />
        <SearchField value={query} onChange={setQuery} label={t.search} className="basis-48" />
      </div>

      {lists.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <ListFilter
            lists={lists}
            open={list.data?.counts.open}
            chosen={inList}
            t={t}
            onChoose={setChosen}
          />
          {inList !== null && (
            <ShareButton
              kind="list"
              writable
              id={inList}
              title={lists.find((item) => item.id === inList)?.name ?? ""}
            />
          )}
        </div>
      )}

      {/* added from "Today" it is for today; from anywhere else it has no day until the owner picks one */}
      <QuickAdd dueOn={tab === "today" ? today : null} t={t} />

      {list.isError && (
        <ErrorNotice
          title={t.loadFailed}
          explanation={t.loadFailedWhy}
          action={t.retry}
          onAction={() => void list.refetch()}
        />
      )}

      {tab === "today" && settled === "" && (
        <div className="grid shrink-0 items-start gap-3 max-sm:order-last md:grid-cols-2">
          <Card variant="warm" className="gap-3 p-4">
            <GoalsCard t={t} onOpen={taskWindow.open} bare title={t["goals.main"]} />
            <PlanStrip t={t} bare />
          </Card>
          <FocusCard t={t} />
        </div>
      )}

      {tab === "board" ? (
        <Board
          tasks={tasks}
          lists={lists}
          today={today}
          t={t}
          onToggle={toggle}
          onOpen={(task) => taskWindow.open(task.id)}
        />
      ) : (
        groupsOf(tab, tasks, today, t).map((group) => (
          <TaskGroup
            key={group.id}
            group={group}
            today={today}
            t={t}
            onToggle={toggle}
            onOpen={(task) => taskWindow.open(task.id)}
          />
        ))
      )}

      {tab !== "board" && list.data && tasks.length === 0 && !list.isError && (
        <Card className="items-center gap-1 px-6 py-10 text-center text-sm">
          <CheckCircle weight="duotone" className="text-accent-text size-8" aria-hidden="true" />
          <p className="font-medium">{tab === "today" ? t.emptyToday : t.emptyOther}</p>
          {tab === "today" && <p className="text-muted-foreground">{t.emptyTodayHint}</p>}
        </Card>
      )}

      <TaskDialog
        id={taskWindow.opened}
        defaultDue={tab === "today" ? today : null}
        lists={lists}
        t={t}
        onClose={taskWindow.close}
      />
    </Page>
  );
}
