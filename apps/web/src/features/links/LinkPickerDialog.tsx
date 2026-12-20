"use client";

import { LinkPicker } from "@mosaic/ui/components/links/link-picker";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { RecordRef } from "@mosaic/api-client";
import { LinkCandidateList } from "./LinkCandidateList";

/** "Link with...": the window over the card, searching every module that offers records */
export function LinkPickerDialog({
  record,
  open,
  onClose,
}: {
  record: RecordRef;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("links");
  const [query, setQuery] = useState("");
  const close = (): void => {
    setQuery("");
    onClose();
  };
  return (
    <LinkPicker
      open={open}
      onClose={close}
      title={t("add")}
      searchLabel={t("search")}
      query={query}
      onQuery={setQuery}
    >
      <LinkCandidateList record={record} query={query.trim()} onLinked={close} />
    </LinkPicker>
  );
}
