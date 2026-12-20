import { useModuleApi, useModuleQueryKey, useNavigate } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Icon } from "@mosaic/ui/components/icon";
import { useQuery } from "@tanstack/react-query";
import { NoteSourceSchema } from "./notes-api.ts";
import type { Strings } from "./strings.ts";

/** Back to the record of another module the note was written for; nothing for the owner's own notes */
export function NoteSourceLink({
  noteId,
  dirty,
  t,
}: {
  noteId: string;
  /** leaving would lose what was typed, so the button waits for a save */
  dirty: boolean;
  t: Strings;
}) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const navigate = useNavigate();
  const found = useQuery({
    queryKey: key("source", noteId),
    queryFn: () => api.get("/note/source", NoteSourceSchema, { id: noteId }),
  });
  const source = found.data?.source;
  if (!source) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={dirty} onClick={() => navigate(source.path)}>
        <Icon name="arrow-square-out" />
        {t.openSource.replace("{name}", source.label)}
      </Button>
      {dirty && <p className="text-meta text-xs">{t.saveFirst}</p>}
    </div>
  );
}
