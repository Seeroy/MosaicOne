"use client";

import { type AccountRights, listModulePackagesOptions } from "@mosaic/api-client";
import { FieldGroup } from "@mosaic/ui/components/field-group";
import { Segmented } from "@mosaic/ui/components/segmented";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { ListChecks, Package, SquaresFour } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";

type Policy = AccountRights["modules"];

/** Which installed packages an account gets: a rule, or its own list */
export function ModuleRightsField({
  value,
  onChange,
}: {
  value: Policy;
  onChange: (value: Policy) => void;
}) {
  const t = useTranslations("rights.modules");
  const locale = useLanguage();
  const list = useQuery(listModulePackagesOptions());
  const packages = list.data?.packages ?? [];
  const chosen = value.mode === "chosen" ? value.slugs : [];
  const pick = (mode: Policy["mode"]): void => {
    if (mode !== "chosen") return onChange({ mode });
    // a list starts from what the rule it replaces gave
    const slugs = packages
      .filter((item) => value.mode === "all" || item.trust === "builtin")
      .map((item) => item.slug);
    onChange({ mode, slugs });
  };
  const set = (slug: string, on: boolean): void =>
    onChange({
      mode: "chosen",
      slugs: on ? [...chosen, slug] : chosen.filter((item) => item !== slug),
    });

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{t("title")}</legend>
      <Segmented
        label={t("title")}
        value={value.mode}
        onChange={pick}
        options={[
          { value: "builtin", label: t("builtin"), icon: Package },
          { value: "all", label: t("all"), icon: SquaresFour },
          { value: "chosen", label: t("chosen"), icon: ListChecks },
        ]}
      />
      <p className="text-muted-foreground text-[13px]">{t(`hint.${value.mode}`)}</p>
      {value.mode === "chosen" && (
        <FieldGroup>
          {packages.map((item) => (
            <SwitchLine
              key={item.slug}
              title={item.name[locale]}
              checked={chosen.includes(item.slug)}
              onChange={(on) => set(item.slug, on)}
            />
          ))}
        </FieldGroup>
      )}
    </fieldset>
  );
}
