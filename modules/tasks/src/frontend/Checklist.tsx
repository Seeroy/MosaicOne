import { SortableItem, SortableList } from "@mosaic/ui/components/sortable";
import {
  ArrowDown,
  ArrowSquareOut,
  ArrowUp,
  CheckCircle,
  DotsThree,
  ListChecks,
  Plus,
  Trash,
  Check,
} from "@phosphor-icons/react";
import { ModuleApiError, useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { Input } from "@mosaic/ui/components/ui/input";
import { useState } from "react";
import type { Strings } from "./strings.ts";
import { type Item, ItemsSchema, type TaskCard } from "./tasks-api.ts";
import { useRefresh } from "./useTasks.ts";

/** The parts of one task: ticked, reordered by dragging or from the menu, and turned into tasks of their own */
export function Checklist({
  task,
  t,
  onComplete,
}: {
  task: TaskCard;
  t: Strings;
  onComplete: () => void;
}) {
  const api = useModuleApi();
  const toast = useToast();
  const refresh = useRefresh();
  const [text, setText] = useState("");
  const items = task.items;
  const done = items.filter((item) => item.done).length;

  const send = async (
    method: "POST" | "PATCH" | "PUT" | "DELETE",
    path: string,
    query: Record<string, string>,
    body?: unknown,
  ): Promise<readonly Item[] | null> => {
    try {
      const answer = await api.send(method, path, ItemsSchema, {
        query: { task: task.id, ...query },
        ...(body !== undefined && { body }),
      });
      return answer.items;
    } catch (error: unknown) {
      if (error instanceof ModuleApiError && error.status === 409) toast.show(t.checklistFull);
      else toast.fail(error);
      return null;
    } finally {
      await refresh();
    }
  };

  const add = async (titles: string[]): Promise<void> => {
    if (titles.length === 0) return;
    setText("");
    if (!(await send("POST", "/items", {}, { titles }))) setText(titles.join(" "));
  };

  const tick = async (item: Item): Promise<void> => {
    const flip = (value: boolean) => send("PATCH", "/item", { id: item.id }, { done: value });
    if (await flip(!item.done))
      toast.show(item.done ? t.unticked : t.ticked, { undo: () => void flip(item.done) });
  };

  const order = (ids: string[]): Promise<readonly Item[] | null> =>
    send("PUT", "/items/order", {}, { ids });

  const move = (id: string, to: number): void => {
    const ids = items.map((item) => item.id).filter((other) => other !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    void order(ids);
  };

  const promote = async (item: Item): Promise<void> => {
    if (await send("POST", "/item/promote", { id: item.id }))
      toast.show(t.promoted, {
        undo: () => void send("DELETE", "/item/promote", { id: item.id }),
      });
  };

  return (
    <section className="flex flex-col gap-1.5" aria-label={t.checklist}>
      <h3 className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
        <ListChecks weight="duotone" className="size-4" aria-hidden="true" />
        {t.checklist}
        {items.length > 0 && (
          <span className="font-mono">
            {done}/{items.length}
          </span>
        )}
      </h3>
      <SortableList
        ids={items.map((item) => item.id)}
        onOrder={(ids) => void order(ids)}
        className="flex flex-col"
      >
        {(id) => {
          const index = items.findIndex((item) => item.id === id);
          const item = items[index];
          if (!item) return null;
          return (
            <SortableItem
              key={item.id}
              id={item.id}
              className="hover:bg-surface-warm rounded-control py-0.5 pr-0.5"
            >
              <Checkbox
                checked={item.done}
                onCheckedChange={() => void tick(item)}
                aria-label={item.title}
                className="size-[18px]"
              />
              <span
                className={`min-w-0 flex-1 break-words text-sm ${item.done ? "text-muted-foreground line-through" : ""}`}
              >
                {item.title}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`${t.itemMenu}: ${item.title}`}
                    />
                  }
                >
                  <DotsThree weight="bold" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-44">
                  <DropdownMenuItem onClick={() => void promote(item)}>
                    <ArrowSquareOut weight="duotone" />
                    {t.toTask}
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={index === 0} onClick={() => move(item.id, index - 1)}>
                    <ArrowUp weight="duotone" />
                    {t.moveUp}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={index === items.length - 1}
                    onClick={() => move(item.id, index + 1)}
                  >
                    <ArrowDown weight="duotone" />
                    {t.moveDown}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void send("DELETE", "/item", { id: item.id })}>
                    <Trash weight="duotone" />
                    {t.removeItem}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SortableItem>
          );
        }}
      </SortableList>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void add(text.trim() === "" ? [] : [text.trim()]);
        }}
      >
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          // a pasted list becomes items, one per line
          onPaste={(event) => {
            const lines = event.clipboardData
              .getData("text")
              .split("\n")
              .map((line) => line.trim().slice(0, 300))
              .filter((line) => line !== "");
            if (lines.length < 2) return;
            event.preventDefault();
            void add(lines.slice(0, 50));
          }}
          placeholder={t.addItemPlaceholder}
          aria-label={t.addItem}
          maxLength={300}
        />
        <Button type="submit" variant="secondary" aria-label={t.addItem} disabled={!text.trim()}>
          <Plus weight="bold" />
        </Button>
      </form>
      {!task.done && items.length > 0 && done === items.length && (
        <div className="bg-accent-soft rounded-control flex flex-wrap items-center gap-2 px-3 py-2 text-[13px]">
          <CheckCircle weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
          <span className="flex-1">{t.allTicked}</span>
          <Button size="sm" variant="primary" onClick={onComplete}>
            <Check weight="bold" aria-hidden="true" />
            {t.closeTask}
          </Button>
        </div>
      )}
    </section>
  );
}
