"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Broadcast, Lightning, Plugs } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { namedPairs, type Pair } from "./changes.ts";
import { PairRows } from "./PairRows";
import { RiskNote } from "./RiskNote";
import { useAddServer } from "./useAddServer.ts";

/** Without headers the server may offer its own sign-in */
export function AddressForm({ onAdded }: { onAdded: () => void }) {
  const t = useTranslations("extensions.add");
  const id = useId();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [headers, setHeaders] = useState<Pair[]>([]);
  const [transport, setTransport] = useState<"http" | "sse">("http");
  const add = useAddServer(onAdded);

  return (
    <div className="flex flex-col gap-4">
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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-title`}>{t("name")}</Label>
        <Input
          id={`${id}-title`}
          autoComplete="off"
          maxLength={100}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Segmented
          label={t("protocol")}
          value={transport}
          onChange={setTransport}
          options={[
            { value: "http", label: "Streamable HTTP", icon: Lightning },
            { value: "sse", label: "SSE", icon: Broadcast },
          ]}
        />
        {transport === "sse" && <p className="text-muted-foreground text-[13px]">{t("legacy")}</p>}
      </div>
      <PairRows
        label={t("headers")}
        addLabel={t("addHeader")}
        pairs={headers}
        onChange={setHeaders}
      />
      <RiskNote />
      <FailureNotice error={add.error} />
      <Button
        variant="primary"
        className="self-end"
        loading={add.isPending}
        disabled={url.trim() === ""}
        onClick={() =>
          add.mutate({
            body: {
              source: {
                kind: "url",
                url: url.trim(),
                transport,
                ...(title.trim() !== "" && { title: title.trim() }),
                headers: namedPairs(headers),
              },
            },
          })
        }
      >
        <Plugs weight="bold" aria-hidden="true" />
        {t("connect")}
      </Button>
    </div>
  );
}
