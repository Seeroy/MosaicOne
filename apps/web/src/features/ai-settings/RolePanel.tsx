"use client";

import {
  type AiRole,
  listAiModelsOptions,
  listAiProvidersOptions,
  listAiRolesQueryKey,
  setAiRoleMutation,
} from "@mosaic/api-client";
import { Disclosure } from "@mosaic/ui/components/disclosure";
import { Label } from "@mosaic/ui/components/ui/label";
import type { ModelValue } from "@mosaic/ui/lib/model-options";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ModelPicker } from "./ModelPicker";
import {
  DAILY_RANGE,
  editsSince,
  pickModel,
  readable,
  type RoleForm,
  sameModel,
  toRoleBody,
  toRoleForm,
  WINDOW_RANGE,
} from "./role-form.ts";
import { RoleCapabilities } from "./RoleCapabilities";
import { RoleNumber } from "./RoleNumber";
import { RolePrices } from "./RolePrices";
import { RoleSpares } from "./RoleSpares";
import { RoleThinking } from "./RoleThinking";
import { isTextRole, type RoleKey } from "./roles.ts";
import { SaveState } from "./SaveState";

/** The model of one role; every choice is saved at once, typed numbers when their field is left */
export function RolePanel({ role, current }: { role: RoleKey; current: AiRole | undefined }) {
  const t = useTranslations("aiSettings.roles");
  const queryClient = useQueryClient();
  const stored = toRoleForm(current);
  // what is stored shows through until a field is edited
  const [edits, setEdits] = useState<Partial<RoleForm>>({});
  const form: RoleForm = { ...stored, ...edits };
  const save = useMutation({
    ...setAiRoleMutation(),
    // one after another, or a slower early answer would undo a later choice
    scope: { id: `ai-role-${role}` },
    // "Saved" appears together with the values the hub has stored
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listAiRolesQueryKey() }),
    // the panel of another role may be open by the time the hub refuses
    meta: QUIET_SUCCESS,
  });

  const { choice } = form;
  const providers = useQuery(listAiProvidersOptions());
  const isShared = (value: ModelValue | null): boolean =>
    providers.data?.providers.find((item) => item.id === value?.providerId)?.shared === true;
  const shared = isShared(choice);
  const models = useQuery({
    ...listAiModelsOptions({ path: { id: choice?.providerId ?? "" } }),
    enabled: choice !== null,
    retry: false,
  });
  const same = sameModel(current, choice);
  // what detection says now: the stored value for the saved model, the provider's list for one picked here
  const detected: AiRole["detected"] | undefined = same
    ? current?.detected
    : models.data?.models.find((item) => item.id === choice?.model);

  const edit = (patch: Partial<RoleForm>): void => setEdits((last) => ({ ...last, ...patch }));
  const send = (next: Partial<RoleForm>): void => {
    const sent = readable(next);
    const whole = { ...stored, ...sent };
    const body = toRoleBody(role, whole, isShared(whole.choice));
    if (!body || JSON.stringify(whole) === JSON.stringify(stored)) return;
    // only the last save calls back, the earlier ones leave the edits alone
    save.mutate(
      { path: { role }, body },
      { onSettled: () => setEdits((last) => editsSince(last, sent)) },
    );
  };
  const sendTyped = (): void => send(edits);
  const change = (patch: Partial<RoleForm>): void => {
    edit(patch);
    send({ ...edits, ...patch });
  };

  return (
    <section aria-labelledby="role-title" className="flex min-w-0 flex-1 flex-col gap-5 p-5 md:p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="role-title" className="text-lg font-semibold">
            {t(`name.${role}`)}
          </h2>
          <p className="text-muted-foreground text-[13px]">{t(`hint.${role}`)}</p>
        </div>
        <SaveState
          pending={save.isPending}
          saved={save.isSuccess && Object.keys(edits).length === 0}
        />
      </header>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`model-${role}`}>{t("model")}</Label>
        <ModelPicker
          id={`model-${role}`}
          value={choice}
          onChange={(next) => change(pickModel(form, current, next))}
          role={role}
          className="w-full"
        />
        {shared && <p className="text-muted-foreground text-[13px]">{t("sharedModel")}</p>}
      </div>
      <FailureNotice error={models.error} />

      {choice !== null && !shared && (
        <>
          <RoleSpares
            role={role}
            main={choice}
            spares={form.spares}
            onChange={(spares) => change({ spares })}
          />
          {isTextRole(role) && (
            <>
              <RoleThinking
                providerId={choice.providerId}
                value={form.thinking}
                onChange={(thinking) => change({ thinking })}
              />
              <RoleCapabilities
                detected={detected}
                overrides={form.overrides}
                onChange={(overrides) => change({ overrides })}
              />
            </>
          )}
          {role === "image" && (
            <RoleNumber
              id="image-daily-limit"
              label={t("dailyLimit")}
              hint={t("dailyLimitHint")}
              range={DAILY_RANGE}
              value={form.dailyLimit}
              onChange={(dailyLimit) => edit({ dailyLimit })}
              onLeave={sendTyped}
            />
          )}
          <Disclosure
            title={t(isTextRole(role) ? "pricesAndWindow" : "prices.title")}
            className="border-border border-t pt-1"
            titleClassName="text-sm"
            contentClassName="flex flex-col gap-5"
          >
            {isTextRole(role) && (
              <RoleNumber
                id={`window-${role}`}
                label={t("contextWindow")}
                hint={
                  detected?.contextTokens == null
                    ? t("windowUnknown")
                    : t("windowDetected", { count: detected.contextTokens })
                }
                range={WINDOW_RANGE}
                value={form.windowText}
                onChange={(windowText) => edit({ windowText })}
                onLeave={sendTyped}
              />
            )}
            <RolePrices
              idPrefix={`price-${role}`}
              listed={same ? current?.listedPrices : undefined}
              value={form.prices}
              onChange={(prices) => edit({ prices })}
              onCurrency={(prices) => change({ prices })}
              onLeave={sendTyped}
              byMinute={role === "voice"}
            />
          </Disclosure>
        </>
      )}
    </section>
  );
}
