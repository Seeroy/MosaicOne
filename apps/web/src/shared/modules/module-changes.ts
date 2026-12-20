import { z } from "zod";

const ChangeSchema = z.object({ slug: z.string() });

const watchers = new Set<{ slug: string; changed: () => void }>();
let source: EventSource | undefined;
let connected = false;

function open(): EventSource {
  const stream = new EventSource("/api/module-ui/changes");
  stream.addEventListener("change", (message: MessageEvent<string>) => {
    let data: unknown;
    try {
      data = JSON.parse(message.data);
    } catch {
      return;
    }
    const change = ChangeSchema.safeParse(data);
    if (!change.success) return;
    for (const watcher of watchers) if (watcher.slug === change.data.slug) watcher.changed();
  });
  // events missed while disconnected are lost, so refetch all on reconnect
  stream.addEventListener("ready", () => {
    if (connected) for (const watcher of watchers) watcher.changed();
    connected = true;
  });
  return stream;
}

/** All components share one stream */
export function watchModule(slug: string, changed: () => void): () => void {
  const watcher = { slug, changed };
  watchers.add(watcher);
  source ??= open();
  return () => {
    watchers.delete(watcher);
    if (watchers.size > 0) return;
    source?.close();
    source = undefined;
    connected = false;
  };
}
