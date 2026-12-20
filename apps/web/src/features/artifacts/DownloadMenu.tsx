"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { DownloadSimple, FileDoc, FileMd, FilePdf } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { downloadHref } from "./artifact-meta.ts";
import { useExportDocument } from "./useExportDocument.ts";

/** A document leaves as it is, as Word or as PDF */
export function DownloadMenu({
  id,
  title,
  version,
}: {
  id: string;
  title: string;
  version: number;
}) {
  const t = useTranslations("artifacts.panel");
  const exporting = useExportDocument(id, title, version);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("download")}
              loading={exporting.isPending}
            />
          }
        >
          <DownloadSimple weight="regular" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("downloadAs")}</DropdownMenuLabel>
            <DropdownMenuItem render={<a href={downloadHref(id, version)} download />}>
              <FileMd weight="duotone" />
              {t("formatMarkdown")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exporting.mutate("docx")}>
              <FileDoc weight="duotone" />
              {t("formatDocx")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exporting.mutate("pdf")}>
              <FilePdf weight="duotone" />
              {t("formatPdf")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <span role="status" className="sr-only">
        {exporting.isPending ? t("exporting") : ""}
      </span>
    </>
  );
}
