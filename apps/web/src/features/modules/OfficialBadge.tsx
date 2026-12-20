import { Badge } from "@mosaic/ui/components/ui/badge";
import { SealCheck } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** Signed by the hub author */
export function OfficialBadge() {
  const t = useTranslations("modules");
  return (
    <Badge variant="secondary">
      <SealCheck weight="duotone" aria-hidden="true" />
      {t("official")}
    </Badge>
  );
}
