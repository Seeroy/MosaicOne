import { useModuleApi, useModuleQueryKey, useNavigate } from "@mosaic/sdk/frontend";
import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { AttachmentListSchema } from "./notes-api.ts";
import type { Strings } from "./strings.ts";

/** nothing while there are no files */
export function NoteAttachments({ noteId, t }: { noteId: string; t: Strings }) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const navigate = useNavigate();
  const files = useQuery({
    queryKey: key("attachments", noteId),
    queryFn: () => api.get("/note/attachments", AttachmentListSchema, { id: noteId }),
  });
  const list = files.data?.attachments ?? [];
  if (list.length === 0) return null;
  return (
    <ul aria-label={t.attachments} className="flex max-h-24 flex-wrap gap-2 overflow-y-auto">
      {list.map((file) => (
        <li key={file.artifactId} className="min-w-0">
          <Button
            variant="ghost"
            size="sm"
            className="max-w-64"
            onClick={() => navigate(`/artifacts?open=${file.artifactId}`)}
          >
            <Icon name="paperclip" />
            <span className="truncate">{file.name}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
