import { useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Plus } from "@phosphor-icons/react";
import { useState } from "react";
import type { Strings } from "./strings.ts";
import { TaskSchema } from "./tasks-api.ts";
import { useRefresh } from "./useTasks.ts";

/** One line that makes a task of what is typed */
export function QuickAdd({ dueOn, t }: { dueOn: string | null; t: Strings }) {
  const api = useModuleApi();
  const toast = useToast();
  const refresh = useRefresh();
  const [title, setTitle] = useState("");

  const add = async (): Promise<void> => {
    const text = title.trim();
    if (text === "") return;
    setTitle("");
    try {
      await api.send("POST", "/tasks", TaskSchema, { body: { title: text, dueOn } });
    } catch (error: unknown) {
      setTitle(text);
      toast.fail(error);
    }
    await refresh();
  };

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t.addPlaceholder}
        aria-label={t.add}
        maxLength={300}
      />
      <Button
        type="submit"
        size="icon"
        variant="secondary"
        aria-label={t.add}
        disabled={title.trim() === ""}
      >
        <Plus weight="bold" />
      </Button>
    </form>
  );
}
