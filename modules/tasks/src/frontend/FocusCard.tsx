import { Segmented } from "@mosaic/ui/components/segmented";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { Pause, Play, Stop, Timer, HourglassHigh, HourglassMedium } from "@phosphor-icons/react";
import { useState } from "react";
import { useGoals } from "./useGoals.ts";
import type { Strings } from "./strings.ts";
import { timerText, useFocus } from "./useFocus.ts";
import { Progress } from "@mosaic/ui/components/ui/progress";

const LENGTHS = ["25", "50", "90"] as const;
type Length = (typeof LENGTHS)[number];
const LENGTH_ICONS = { "25": Timer, "50": HourglassMedium, "90": HourglassHigh } as const;
const NONE = "none";

/** The timer: a running session with its countdown, or the way to start one on a goal of the day */
export function FocusCard({ t, hero = false }: { t: Strings; hero?: boolean }) {
  const worked = (value: { today: number; week: number }): string =>
    `${t["focus.today"]} ${value.today} ${t["focus.min"]} · ${t["focus.week"]} ${value.week} ${t["focus.min"]}`;
  const { active, left, minutes, act, busy, loaded } = useFocus();
  const goals = useGoals();
  const [length, setLength] = useState<Length>("25");
  const [task, setTask] = useState(NONE);
  if (!loaded) return null;
  const open = goals.data?.goals.filter((goal) => !goal.done) ?? [];
  const begin = (): void =>
    void act("tasks.focus_start", {
      minutes: Number(length),
      ...(open.some((goal) => goal.id === task) && { taskId: task }),
    });
  const toggle = active
    ? {
        label: active.paused ? t["focus.resume"] : t["focus.pause"],
        icon: active.paused ? Play : Pause,
        press: (): void => void act("tasks.focus_pause", { paused: !active.paused }),
      }
    : { label: t["focus.start"], icon: Play, press: begin };

  return (
    <Card variant={hero ? "warm" : "solid"} className={cn("gap-3", hero ? "p-4 sm:p-5" : "p-3")}>
      <div className="flex items-center gap-2">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
          <Timer weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
          {t["focus.title"]}
        </h2>
        {/* on the main screen the one thing to press sits in the corner */}
        {hero && (
          <Button
            size="icon"
            variant={active ? "secondary" : "primary"}
            className={cn("rounded-full", !active && "text-primary-foreground")}
            disabled={busy}
            aria-label={toggle.label}
            onClick={toggle.press}
          >
            <toggle.icon weight="fill" />
          </Button>
        )}
        {!hero && minutes && (
          <span className="text-muted-foreground text-xs">{worked(minutes)}</span>
        )}
      </div>
      {active ? (
        <>
          <p className={cn("truncate text-sm", hero && "mt-auto")}>
            {active.taskTitle || t["focus.noTask"]}
          </p>
          <p
            className={cn(
              "font-mono text-[42px] leading-none font-semibold tabular-nums",
              active.paused && "text-muted-foreground",
            )}
            role="timer"
          >
            {timerText(left)}
          </p>
          {active.paused && <p className="text-muted-foreground text-xs">{t["focus.paused"]}</p>}
          <Progress value={100 - Math.min(100, (left / (active.plannedMinutes * 60)) * 100)} />
          <div className="flex gap-2">
            {!hero && (
              <Button size="sm" disabled={busy} onClick={toggle.press}>
                <toggle.icon weight="fill" />
                {toggle.label}
              </Button>
            )}
            <Button
              size="sm"
              variant={hero ? "secondary" : "primary"}
              disabled={busy}
              onClick={() => void act("tasks.focus_stop")}
            >
              <Stop weight="fill" />
              {t["focus.stop"]}
            </Button>
          </div>
        </>
      ) : (
        <>
          {hero && (
            <p
              className="mt-auto font-mono text-[32px] leading-none font-medium tracking-tight tabular-nums sm:text-[42px]"
              aria-hidden="true"
            >
              {length}:00
            </p>
          )}
          <Segmented<Length>
            {...(hero && { className: "[&_svg]:hidden" })}
            label={t["focus.length"]}
            value={length}
            onChange={setLength}
            options={LENGTHS.map((value) => ({
              value,
              icon: LENGTH_ICONS[value],
              label: `${value} ${t["focus.min"]}`,
            }))}
          />
          <SelectField
            aria-label={t["focus.task"]}
            placeholder={t["focus.task"]}
            value={open.some((goal) => goal.id === task) ? task : NONE}
            onValueChange={setTask}
            options={[
              { value: NONE, label: t["focus.noTask"] },
              ...open.map((goal) => ({ value: goal.id, label: goal.title })),
            ]}
          />
          {hero ? (
            minutes && <p className="text-muted-foreground text-xs">{worked(minutes)}</p>
          ) : (
            <Button
              variant="primary"
              size="sm"
              className="self-start"
              disabled={busy}
              onClick={begin}
            >
              <Play weight="fill" />
              {t["focus.start"]}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
