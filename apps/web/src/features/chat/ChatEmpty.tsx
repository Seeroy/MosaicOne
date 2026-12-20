import { LogoMark } from "@mosaic/ui/components/logo";
import { useTranslations } from "next-intl";

/** The greeting of a chat with nothing in it yet */
export function ChatEmpty() {
  const t = useTranslations("chat");
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center sm:gap-3 sm:py-24">
      <LogoMark className="size-12 sm:size-16" />
      <h1 className="text-[22px] font-semibold tracking-tight">{t("emptyTitle")}</h1>
      <p className="text-muted-foreground max-w-sm text-sm">{t("emptyHint")}</p>
    </div>
  );
}
