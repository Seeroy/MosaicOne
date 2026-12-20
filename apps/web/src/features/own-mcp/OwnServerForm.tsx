"use client";

import { addOwnMcpServerMutation } from "@mosaic/api-client";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Plugs } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState } from "react";
import { namedPairs, type Pair } from "@/features/extensions/changes.ts";
import { PairRows } from "@/features/extensions/PairRows";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useRefreshOwnServers } from "./useRefreshOwnServers.ts";

export function OwnServerForm() {
  const t = useTranslations("extensions.add");
  const own = useTranslations("rights.mcp");
  const id = useId();
  const refresh = useRefreshOwnServers();
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState<Pair[]>([]);
  const add = useMutation({
    ...addOwnMcpServerMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => {
      setUrl("");
      setHeaders([]);
      return refresh();
    },
  });
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    add.mutate({
      body: { source: { kind: "url", url: url.trim(), headers: namedPairs(headers) } },
    });
  };

  return (
    <form
      onSubmit={submit}
      className="bg-surface-solid rounded-card ring-border flex flex-col gap-4 p-5 shadow-sm ring-1"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-url`}>{t("url")}</Label>
        <Input
          id={`${id}-url`}
          type="url"
          autoComplete="off"
          placeholder="https://mcp.acme.test/mcp"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </div>
      <PairRows
        label={t("headers")}
        addLabel={t("addHeader")}
        pairs={headers}
        onChange={setHeaders}
      />
      <NoteBox tone="warn">{own("risk")}</NoteBox>
      <FailureNotice error={add.error} />
      <Button
        type="submit"
        variant="primary"
        className="self-end"
        loading={add.isPending}
        disabled={url.trim() === ""}
      >
        <Plugs weight="bold" aria-hidden="true" />
        {t("connect")}
      </Button>
    </form>
  );
}
