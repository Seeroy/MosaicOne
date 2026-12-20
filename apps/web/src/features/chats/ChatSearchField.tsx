"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { Input } from "@mosaic/ui/components/ui/input";
import { useTranslations } from "next-intl";

export function ChatSearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("chats");
  return (
    <label className="relative block">
      <MagnifyingGlass
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        maxLength={200}
        placeholder={t("search")}
        aria-label={t("search")}
        onChange={(event) => onChange(event.target.value)}
        className="pl-8"
      />
    </label>
  );
}
