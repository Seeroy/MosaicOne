import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Plus } from "@phosphor-icons/react";
import { useState } from "react";
import type { Strings } from "./strings.ts";

/** One line that adds a task to a shared list the user may edit */
export function SharedAddForm({
  t,
  onAdd,
}: {
  t: Strings;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");

  const submit = async (): Promise<void> => {
    const text = title.trim();
    if (text === "") return;
    setTitle("");
    // a refused line stays in the field, so nothing typed is lost
    if (!(await onAdd(text))) setTitle(text);
  };

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t.sharedAddPlaceholder}
        aria-label={t.sharedAdd}
        maxLength={300}
      />
      <Button
        type="submit"
        size="icon"
        variant="secondary"
        aria-label={t.sharedAdd}
        disabled={title.trim() === ""}
      >
        <Plus weight="bold" />
      </Button>
    </form>
  );
}
