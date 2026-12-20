import { Files } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** What an empty library says: nothing found, an empty trash or no files yet */
export function ArtifactsEmpty({ filtered, trashed }: { filtered: boolean; trashed: boolean }) {
  const t = useTranslations("artifacts");
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center text-sm">
      <Files weight="duotone" className="size-8" aria-hidden="true" />
      <p className="text-foreground font-medium">
        {filtered ? t("emptySearch") : trashed ? t("emptyTrash") : t("empty")}
      </p>
      <p className="max-w-sm">
        {filtered ? t("emptySearchHint") : trashed ? t("emptyTrashHint") : t("emptyHint")}
      </p>
    </div>
  );
}
