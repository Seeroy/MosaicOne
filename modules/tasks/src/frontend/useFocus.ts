import { useAction, useModuleApi, useModuleQueryKey, useToast } from "@mosaic/sdk/frontend";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { strings } from "./strings.ts";

const StatusSchema = z.object({
  active: z
    .object({
      taskId: z.uuid().nullable(),
      taskTitle: z.string(),
      plannedMinutes: z.number(),
      paused: z.boolean(),
      remainingSeconds: z.number(),
    })
    .nullable(),
  minutes: z.object({ today: z.number(), week: z.number() }),
});

/** A session started in the chat or the bot shows up within this */
const REFRESH_MS = 15_000;

// the hero, the sidebar and the screen of tasks all watch the same timer: its end is said once
const SAID_FOR_MS = 60_000;
let saidAt = 0;

const pad = (value: number): string => String(value).padStart(2, "0");
export const timerText = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
};

/** counted down from when the server answer arrived, so a wrong browser clock does not matter */
export function useFocus() {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const client = useQueryClient();
  const { run, busy } = useAction();
  const status = useQuery({
    queryKey: key("focus"),
    queryFn: () => api.get("/focus", StatusSchema),
    refetchInterval: REFRESH_MS,
  });
  const active = status.data?.active ?? null;
  const ticking = active !== null && !active.paused;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  const passed = ticking ? Math.max(0, Math.floor((now - status.dataUpdatedAt) / 1000)) : 0;
  const left = active ? Math.max(0, active.remainingSeconds - passed) : 0;

  const toast = useToast();
  const over = ticking && left === 0;
  const { refetch } = status;
  const finish = useRef<() => Promise<void>>(async () => undefined);
  finish.current = async () => {
    const ended = active;
    const fresh = await refetch();
    if (!ended || fresh.data?.active !== null || Date.now() - saidAt < SAID_FOR_MS) return;
    saidAt = Date.now();
    const t = strings();
    const { taskId } = ended;
    toast.show(
      [`${t["focus.title"]} ${ended.plannedMinutes} ${t["focus.min"]}`, ended.taskTitle]
        .filter(Boolean)
        .join(" · "),
      taskId
        ? {
            action: {
              label: t["focus.markDone"],
              onClick: () => void act("tasks.complete", { id: taskId, done: true }),
            },
          }
        : undefined,
    );
  };
  useEffect(() => {
    if (over) void finish.current();
  }, [over]);

  const act = async (tool: string, input: Record<string, unknown> = {}): Promise<void> => {
    await run({ tool, input });
    await client.invalidateQueries({ queryKey: key() });
  };

  return { active, left, minutes: status.data?.minutes, act, busy, loaded: status.isSuccess };
}
