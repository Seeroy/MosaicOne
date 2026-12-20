import { useTranslations } from "next-intl";

/** Ticks every file of the page at once */
export function SelectAll({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useTranslations("artifacts");
  return (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        id="select-all"
        className="accent-primary size-4"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <label htmlFor="select-all" className="text-muted-foreground text-xs">
        {t("selectAll")}
      </label>
    </div>
  );
}
