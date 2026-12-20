import { useNavigate } from "@mosaic/sdk/frontend";
import { Timer } from "@phosphor-icons/react";
import { useMemo } from "react";
import { strings } from "./strings.ts";
import { useFocus } from "./useFocus.ts";

export function FocusBadge() {
  const t = useMemo(() => strings(), []);
  const navigate = useNavigate();
  const { active, left } = useFocus();
  if (!active) return null;
  const minutes = Math.max(1, Math.ceil(left / 60));
  return (
    <button
      type="button"
      onClick={() => navigate("/m/tasks/focus")}
      aria-label={`${t["focus.title"]}: ${active.taskTitle || t["focus.noTask"]}`}
      className="text-mnt focus-visible:ring-ring flex h-7 items-center gap-1.5 rounded-full bg-[color-mix(in_oklab,var(--mnt)_14%,transparent)] px-2.5 text-xs font-medium outline-none focus-visible:ring-2 max-sm:hidden"
    >
      <Timer weight="duotone" className="size-3.5" aria-hidden="true" />
      {t["focus.title"]}
      <span className="font-mono tabular-nums">
        {active.paused ? t["focus.pause"] : `${minutes} ${t["focus.min"]}`}
      </span>
    </button>
  );
}
