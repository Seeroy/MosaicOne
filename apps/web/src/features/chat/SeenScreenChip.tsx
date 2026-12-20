import { Eye, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** Says which screen the agent sees with the next message, with the way to take it away */
export function SeenScreenChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const t = useTranslations("chat");
  return (
    <p className="bg-accent-soft flex max-w-full items-center gap-1.5 self-start rounded-full py-1 pr-1 pl-3 text-xs">
      <Eye weight="duotone" className="text-accent-text size-3.5" aria-hidden="true" />
      <span className="truncate">{t("screen.seen", { screen: label })}</span>
      <button
        type="button"
        aria-label={t("screen.remove")}
        onClick={onRemove}
        className="hover:bg-surface-warm relative grid size-5 shrink-0 place-items-center rounded-full after:absolute after:-inset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X weight="bold" className="size-3" aria-hidden="true" />
      </button>
    </p>
  );
}
