import { PencilSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";

/** How many drafts wait below; a press scrolls down to them */
export function DraftsButton({
  count,
  end,
}: {
  count: number;
  end: RefObject<HTMLDivElement | null>;
}) {
  const t = useTranslations("chat");
  return (
    <button
      type="button"
      onClick={() =>
        end.current?.scrollIntoView({
          block: "end",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        })
      }
      className="bg-accent-soft text-accent-text focus-visible:ring-ring flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium outline-none focus-visible:ring-2 pointer-coarse:py-2"
    >
      <PencilSimple weight="duotone" className="size-3.5" aria-hidden="true" />
      {t("drafts", { count })}
    </button>
  );
}
