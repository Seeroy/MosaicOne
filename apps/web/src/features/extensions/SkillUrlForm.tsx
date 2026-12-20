"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { DownloadSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

export function SkillUrlForm({
  busy,
  onInstall,
}: {
  busy: boolean;
  onInstall: (url: string) => void;
}) {
  const t = useTranslations("extensions.add");
  const id = useId();
  const [url, setUrl] = useState("");
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onInstall(url.trim());
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{t("skillUrl")}</Label>
        <Input
          id={id}
          type="url"
          required
          autoComplete="off"
          placeholder="https://github.com/acme/skills/tree/main/greeting"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <p className="text-muted-foreground text-[13px]">{t("skillUrlHint")}</p>
      </div>
      <Button type="submit" variant="primary" className="self-end" loading={busy}>
        <DownloadSimple weight="bold" aria-hidden="true" />
        {t("install")}
      </Button>
    </form>
  );
}
