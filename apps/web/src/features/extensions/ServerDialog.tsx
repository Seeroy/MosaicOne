"use client";

import type { McpServer } from "@mosaic/api-client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { ServerDetails } from "./ServerDetails";

export function ServerDialog({
  server,
  onClose,
}: {
  server: McpServer | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={server !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent tall className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        {server && (
          <>
            <DialogHeader>
              <DialogTitle>{server.title}</DialogTitle>
              <DialogDescription>{server.description}</DialogDescription>
            </DialogHeader>
            <ServerDetails key={server.id} server={server} onClose={onClose} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
