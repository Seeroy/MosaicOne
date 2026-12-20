import { useNavigate } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Pause, Timer } from "@phosphor-icons/react";
import { useMemo } from "react";
import { strings } from "./strings.ts";
import { timerText, useFocus } from "./useFocus.ts";

/** The slot `sidebar.footer`: the running timer, wherever in the app the owner is; nothing without one */
export function FocusMini({ collapsed }: { collapsed?: unknown }) {
  const t = useMemo(() => strings(), []);
  const navigate = useNavigate();
  const { active, left } = useFocus();
  if (!active) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className={collapsed === true ? "relative w-full px-0" : "w-full justify-start gap-2"}
      aria-label={`${t["focus.title"]}: ${active.taskTitle || t["focus.noTask"]}`}
      onClick={() => navigate("/m/tasks/focus")}
    >
      {active.paused ? (
        <Pause weight="fill" />
      ) : (
        <Timer weight="duotone" className="text-accent-text" />
      )}
      {collapsed === true ? (
        !active.paused && (
          <span
            aria-hidden="true"
            className="bg-primary absolute top-1 right-2 size-1.5 animate-pulse rounded-full motion-reduce:animate-none"
          />
        )
      ) : (
        <>
          <span className="font-mono tabular-nums">{timerText(left)}</span>
          <span className="text-muted-foreground min-w-0 truncate">{active.taskTitle}</span>
        </>
      )}
    </Button>
  );
}
