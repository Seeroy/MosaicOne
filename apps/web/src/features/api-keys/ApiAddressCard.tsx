"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { BookOpenText } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { CopyButton } from "@/shared/copy/CopyButton";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

const API_DOCS_URL =
  "https://rest.wiki/?https://raw.githubusercontent.com/Seeroy/MosaicOne/main/packages/api-client/openapi.json";
const HEADER = "Authorization: Bearer mo_...";

/** Where a program sends its requests, how it names its key and where the methods are described */
export function ApiAddressCard() {
  const t = useTranslations("apiKeys.address");
  const inBrowser = useInBrowser();
  const address = inBrowser ? `${window.location.origin}/api` : "/api";
  const rows = [
    { key: "endpoint", text: address },
    { key: "header", text: HEADER },
  ] as const;
  return (
    <Card id="api-address" className="shrink-0 gap-4 p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        <Button
          variant="outline"
          size="sm"
          render={<a href={API_DOCS_URL} target="_blank" rel="noreferrer" />}
        >
          <BookOpenText weight="duotone" aria-hidden="true" />
          {t("docs")}
        </Button>
      </header>
      <dl className="grid items-center gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <dt className="text-muted-foreground text-sm">{t(row.key)}</dt>
            <dd className="bg-surface-warm rounded-control flex min-w-0 items-center gap-2 py-1 pr-1 pl-3">
              <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{row.text}</code>
              <CopyButton text={row.text} />
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
