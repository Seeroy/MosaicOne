"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { UploadSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

export function ArtifactUploadButton({
  busy,
  onFiles,
}: {
  busy: boolean;
  onFiles: (files: File[]) => void;
}) {
  const t = useTranslations("artifacts");
  const upload = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={upload}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          if (files.length > 0) onFiles(files);
          event.target.value = "";
        }}
      />
      <Button variant="primary" loading={busy} onClick={() => upload.current?.click()}>
        <UploadSimple weight="bold" />
        {busy ? t("uploading") : t("upload")}
      </Button>
    </>
  );
}
