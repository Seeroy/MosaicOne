"use client";

import type { McpRegistryPage } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowLeft, Cloud, HardDrives, Plugs } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { changedValues, type Draft } from "./changes.ts";
import { KeyFields } from "./KeyFields";
import { RiskNote } from "./RiskNote";
import { useAddServer } from "./useAddServer.ts";

export type RegistryEntry = McpRegistryPage["servers"][number];

export function RegistryEntryForm({
  entry,
  onBack,
  onAdded,
}: {
  entry: RegistryEntry;
  onBack: () => void;
  onAdded: () => void;
}) {
  const t = useTranslations("extensions.add");
  const [mode, setMode] = useState<"remote" | "local">(entry.remote ? "remote" : "local");
  const [draft, setDraft] = useState<Draft>({});
  const add = useAddServer(onAdded);
  const fields = (mode === "remote" ? entry.remote?.fields : entry.local?.fields) ?? [];

  const submit = (): void => {
    const values = Object.fromEntries(
      Object.entries(changedValues(draft)).flatMap(([name, value]) =>
        value === null ? [] : [[name, value]],
      ),
    );
    add.mutate({ body: { source: { kind: "registry", name: entry.name, mode }, values } });
  };

  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        <ArrowLeft weight="bold" aria-hidden="true" />
        {t("back")}
      </Button>
      <div className="flex flex-col gap-1">
        <h3 className="text-[15px] font-semibold">{entry.title}</h3>
        <p className="text-meta font-mono text-xs break-all">
          {entry.name} · v{entry.version}
        </p>
        <p className="text-muted-foreground text-sm">{entry.description}</p>
      </div>
      {entry.remote && entry.local && (
        <Segmented
          label={t("where")}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setDraft({});
          }}
          options={[
            { value: "remote", label: t("remote"), icon: Cloud },
            { value: "local", label: t("local"), icon: HardDrives },
          ]}
        />
      )}
      <p className="bg-surface-warm rounded-small px-3 py-2 font-mono text-xs break-all">
        {mode === "remote"
          ? entry.remote?.url
          : `${entry.local?.runtime === "pypi" ? "uvx" : "bun x --bun"} ${entry.local?.identifier ?? ""}@${entry.local?.version ?? ""}`}
      </p>
      {mode === "remote" && entry.remote?.transport === "sse" && (
        <p className="text-muted-foreground text-[13px]">{t("legacy")}</p>
      )}
      <KeyFields fields={fields} draft={draft} onChange={setDraft} />
      <RiskNote />
      <FailureNotice error={add.error} />
      <Button variant="primary" className="self-end" loading={add.isPending} onClick={submit}>
        <Plugs weight="bold" aria-hidden="true" />
        {t("connect")}
      </Button>
    </div>
  );
}
