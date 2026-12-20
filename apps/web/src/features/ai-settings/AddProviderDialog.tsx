"use client";

import { Plus } from "@phosphor-icons/react";
import { createAiProviderMutation, listAiProvidersQueryKey } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { KindPicker } from "./KindPicker";
import type { KindView } from "./kinds";
import { PrivateAddressField } from "./PrivateAddressField";
import { ProviderAddressField } from "./ProviderAddressField";
import { type ProviderField, trimmed } from "./provider-form";
import { ProviderOptionsFields } from "./ProviderOptionsFields";
import { ProviderParamsFields } from "./ProviderParamsFields";

export function AddProviderDialog({
  open,
  onOpenChange,
  kinds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kinds: KindView[];
}) {
  const t = useTranslations("aiSettings.providers");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const create = useMutation({
    ...createAiProviderMutation(),
    meta: { success: t("added"), error: false },
  });
  const [kindId, setKindId] = useState<string>(kinds[0]?.kind ?? "");
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [params, setParams] = useState<Record<string, string>>({});
  const [localAllowed, setLocalAllowed] = useState(false);

  const kind = kinds.find((item) => item.kind === kindId) ?? kinds[0];
  const asked = kind?.params ?? [];
  const refused = useFieldErrors<ProviderField>(create.error, {
    name: {},
    baseUrl: { codes: ["AI_ENDPOINT_REJECTED"] },
    apiKey: { codes: ["AI_PROVIDER_AUTH"] },
    allowPrivateAddress: {},
    ...Object.fromEntries(asked.map((param) => [`params.${param.key}`, {}])),
  });
  const nameField = refused.field("name", "provider-name");
  const urlField = refused.field("baseUrl", "provider-url", "provider-url-hint");
  const keyField = refused.field("apiKey", "provider-key");

  const needsUrl = kind !== undefined && (kind.baseUrl === null || kind.editableUrl);
  const ready =
    kind !== undefined &&
    name.trim() !== "" &&
    (apiKey !== "" || kind.keyOptional) &&
    asked.every((param) => (params[param.key] ?? "").trim() !== "") &&
    (kind.baseUrl !== null || baseUrl.trim() !== "");

  // values typed for one kind mean nothing for another, permission least of all
  const choose = (next: string): void => {
    setKindId(next);
    setBaseUrl("");
    setFlags({});
    setParams({});
    setLocalAllowed(false);
    create.reset();
  };

  const submit = (): void => {
    if (!kind) return;
    create.mutate(
      {
        body: {
          kind: kind.kind,
          name: name.trim(),
          apiKey,
          options: flags,
          params: trimmed(params),
          allowPrivateAddress: kind.privateAddress && localAllowed,
          ...(needsUrl && baseUrl.trim() !== "" && { baseUrl: baseUrl.trim() }),
        },
      },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: listAiProvidersQueryKey() });
          setName("");
          setApiKey("");
          setBaseUrl("");
          setFlags({});
          setParams({});
          setLocalAllowed(false);
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("add")}</DialogTitle>
          <DialogDescription>{t("keyHint")}</DialogDescription>
        </DialogHeader>
        <form
          ref={refused.form}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) submit();
          }}
        >
          <KindPicker kinds={kinds} kind={kind} onChange={choose} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="provider-name">{t("name")}</Label>
            <Input
              id="provider-name"
              {...nameField.control}
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
            />
            {nameField.error}
          </div>
          {needsUrl && (
            <ProviderAddressField
              id="provider-url"
              kind={kind}
              field={urlField}
              value={baseUrl}
              onChange={setBaseUrl}
            />
          )}
          {kind?.privateAddress && (
            <PrivateAddressField
              field={refused.field("allowPrivateAddress", "provider-local")}
              checked={localAllowed}
              onChange={setLocalAllowed}
            />
          )}
          <ProviderParamsFields
            idPrefix="provider-param"
            params={asked}
            field={(key, id, hintId) => refused.field(`params.${key}`, id, hintId)}
            value={params}
            onChange={setParams}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="provider-key">
              {kind?.keyOptional ? t("apiKeyOptional") : t("apiKey")}
            </Label>
            <Input
              id="provider-key"
              {...keyField.control}
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            {keyField.error}
          </div>
          {kind && (
            <ProviderOptionsFields options={kind.options} value={flags} onChange={setFlags} />
          )}
          {refused.rest && <ProblemNotice problem={refused.rest} />}
          <p className="text-muted-foreground text-xs text-pretty">{t("disclaimer")}</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {common("cancel")}
            </Button>
            <Button type="submit" variant="primary" loading={create.isPending} disabled={!ready}>
              <Plus weight="bold" aria-hidden="true" />
              {t("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
