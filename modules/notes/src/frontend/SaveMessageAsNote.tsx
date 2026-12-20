import { useAction, useNavigate } from "@mosaic/sdk/frontend";
import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { useState } from "react";
import { z } from "zod";
import { titleOf } from "./notes-api.ts";
import { strings } from "./strings.ts";

const MAX_BODY = 50_000;

const Created = z.object({ id: z.uuid() });

/** Under a message of a chat: its text becomes a note, named after its first line */
export function SaveMessageAsNote({ text }: { text?: unknown }) {
  const t = strings();
  const action = useAction();
  const navigate = useNavigate();
  const [saved, setSaved] = useState<string | null>(null);
  if (typeof text !== "string" || text.trim() === "") return null;

  const save = async (): Promise<void> => {
    const body = text.slice(0, MAX_BODY);
    const outcome = await action.run({
      tool: "notes.create",
      input: { title: titleOf("", body) || t.untitled, body },
    });
    if (outcome.status !== "done") return;
    const created = Created.safeParse(outcome.result);
    if (created.success) setSaved(created.data.id);
  };

  const label = saved === null ? t.message.save : t.message.open;
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        loading={action.busy}
        onClick={() => (saved === null ? void save() : navigate(`/m/notes/${saved}`))}
      >
        <Icon
          name={saved === null ? "note" : "check"}
          {...(saved !== null && { className: "text-success" })}
        />
      </Button>
    </Tooltip>
  );
}
