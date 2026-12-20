"use client";

import {
  listAiBalancesQueryKey,
  listAiModelsQueryKey,
  listAiProvidersQueryKey,
  listAiRolesQueryKey,
  updateAiProviderMutation,
  type AiProvider,
} from "@mosaic/api-client";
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
import { Check } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import type { KindView } from "./kinds";
import { PrivateAddressField } from "./PrivateAddressField";
import { ProviderAddressField } from "./ProviderAddressField";
import { type ProviderField, trimmed } from "./provider-form";
import { ProviderOptionsFields } from "./ProviderOptionsFields";
import { ProviderParamsFields } from "./ProviderParamsFields";

/** The stored key is never shown, an empty field keeps it */
export function EditProviderDialog({
  provider,
  kind,
  onClose,
}: {
  provider: AiProvider;
  kind: KindView;
  onClose: () => void;
}) {
  const t = useTranslations("aiSettings.providers");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const update = useMutation({ ...updateAiProviderMutation(), meta: INLINE_ERROR });
  const [name, setName] = useState(provider.name);
  const [baseUrl, setBaseUrl] = useState(provider.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [flags, setFlags] = useState(provider.options);
  const [params, setParams] = useState(provider.params);
  const [localAllowed, setLocalAllowed] = useState(provider.privateAddress);
  const refused = useFieldErrors<ProviderField>(update.error, {
    name: {},
    baseUrl: { codes: ["AI_ENDPOINT_REJECTED"] },
    apiKey: { codes: ["AI_PROVIDER_AUTH", "AI_KEY_REQUIRED_FOR_ADDRESS"] },
    allowPrivateAddress: {},
    ...Object.fromEntries(kind.params.map((param) => [`params.${param.key}`, {}])),
  });
  const nameField = refused.field("name", `name-${provider.id}`);
  const urlField = refused.field("baseUrl", `url-${provider.id}`, `url-${provider.id}-hint`);
  const keyField = refused.field("apiKey", `key-${provider.id}`, `key-hint-${provider.id}`);

  // the server also rejects a new address for an isolated module kind that looks editable
  const editableUrl = kind.baseUrl === null || kind.editableUrl;
  const moved = editableUrl && baseUrl.trim() !== "" && baseUrl.trim() !== provider.baseUrl;
  const needsKey = moved && !kind.keyOptional;
  const ready =
    name.trim() !== "" &&
    (!needsKey || apiKey !== "") &&
    kind.params.every((param) => (params[param.key] ?? "").trim() !== "");

  // the permission is tied to one address, a new one needs it again
  const move = (next: string): void => {
    setBaseUrl(next);
    setLocalAllowed(next.trim() === provider.baseUrl && provider.privateAddress);
  };
  const keyHint = (): string => {
    if (!moved) return t("keyHint");
    return kind.keyOptional ? t("keyDropped") : t("keyAgain");
  };

  const submit = (): void => {
    update.mutate(
      {
        path: { id: provider.id },
        body: {
          name: name.trim(),
          options: flags,
          ...(kind.params.length > 0 && { params: trimmed(params) }),
          ...(kind.privateAddress && { allowPrivateAddress: localAllowed }),
          ...(apiKey !== "" && { apiKey }),
          ...(moved && { baseUrl: baseUrl.trim() }),
        },
      },
      {
        onSuccess: () => {
          for (const queryKey of [
            listAiProvidersQueryKey(),
            listAiModelsQueryKey({ path: { id: provider.id } }),
            listAiRolesQueryKey(),
            listAiBalancesQueryKey(),
          ]) {
            void queryClient.invalidateQueries({ queryKey });
          }
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("editTitle")}</DialogTitle>
          <DialogDescription>{t("editHint")}</DialogDescription>
        </DialogHeader>
        <form
          ref={refused.form}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) submit();
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`name-${provider.id}`}>{t("name")}</Label>
            <Input
              id={`name-${provider.id}`}
              {...nameField.control}
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
            />
            {nameField.error}
          </div>
          {editableUrl && (
            <ProviderAddressField
              id={`url-${provider.id}`}
              kind={kind}
              field={urlField}
              value={baseUrl}
              onChange={move}
            />
          )}
          {kind.privateAddress && (
            <PrivateAddressField
              field={refused.field("allowPrivateAddress", `local-${provider.id}`)}
              checked={localAllowed}
              onChange={setLocalAllowed}
            />
          )}
          <ProviderParamsFields
            idPrefix={`param-${provider.id}`}
            params={kind.params}
            field={(key, id, hintId) => refused.field(`params.${key}`, id, hintId)}
            value={params}
            onChange={setParams}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`key-${provider.id}`}>
              {kind.keyOptional ? t("apiKeyOptional") : t("apiKey")}
            </Label>
            <Input
              id={`key-${provider.id}`}
              {...keyField.control}
              type="password"
              value={apiKey}
              placeholder={moved ? "" : t("keepKey")}
              onChange={(event) => setApiKey(event.target.value)}
              autoComplete="new-password"
              spellCheck={false}
              required={needsKey}
            />
            {keyField.error}
            <p
              id={`key-hint-${provider.id}`}
              className="text-muted-foreground text-xs"
              aria-live="polite"
            >
              {keyHint()}
            </p>
          </div>
          <ProviderOptionsFields options={kind.options} value={flags} onChange={setFlags} />
          {refused.rest && <ProblemNotice problem={refused.rest} />}
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {common("cancel")}
            </Button>
            <Button type="submit" variant="primary" loading={update.isPending} disabled={!ready}>
              <Check weight="bold" aria-hidden="true" />
              {common("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
