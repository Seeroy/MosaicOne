"use client";

import { confirmDialog } from "@mosaic/ui/modals";
import { ShieldCheck, ArrowCounterClockwise, Check, Trash } from "@phosphor-icons/react";
import {
  disableTotpMutation,
  enableTotpMutation,
  getSecurityStatusOptions,
  getSecurityStatusQueryKey,
  regenerateRecoveryCodesMutation,
  startTotpSetupMutation,
} from "@mosaic/api-client";
import { QrCode } from "@mosaic/ui/components/qr-code";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { StepUpForm } from "./StepUpForm";

/** Also used in the first-run wizard */
export function TotpPanel() {
  const t = useTranslations("security");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const status = useQuery(getSecurityStatusOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: getSecurityStatusQueryKey() });
  const setup = useMutation({ ...startTotpSetupMutation(), meta: OWN_FEEDBACK });
  const enable = useMutation({
    ...enableTotpMutation(),
    onSuccess: refresh,
    meta: { success: t("totp.enabled"), error: false },
  });
  const disable = useMutation({
    ...disableTotpMutation(),
    onSuccess: refresh,
    meta: { success: t("totp.disabled"), error: false },
  });
  const regenerate = useMutation({
    ...regenerateRecoveryCodesMutation(),
    onSuccess: refresh,
    // the new codes appear on screen
    meta: OWN_FEEDBACK,
  });
  const refused = useFieldErrors(enable.error, { code: { codes: ["TOTP_CODE_INVALID"] } });
  const codeField = refused.field("code", "totp-code");
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);

  const data = status.data;
  const open = data?.stepUpUntil != null;

  return (
    <div className="flex flex-col gap-8">
      <FailureNotice error={status.error} />

      {codes && (
        <div role="status" className="bg-accent-soft rounded-card flex flex-col gap-3 p-4">
          <p className="text-sm font-medium">{t("codes.once")}</p>
          <ul className="grid grid-cols-2 gap-1.5 font-mono text-sm">
            {codes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setCodes(null)}>
            <Check weight="bold" aria-hidden="true" />
            {t("codes.saved")}
          </Button>
        </div>
      )}

      <section className="flex flex-col gap-3" aria-labelledby="totp-title">
        <div className="flex items-center gap-3">
          <h2 id="totp-title" className="text-lg font-semibold">
            {t("totp.title")}
          </h2>
          {data && (
            <Badge variant={data.totpEnabled ? "secondary" : "outline"}>
              {data.totpEnabled ? t("totp.on") : t("totp.off")}
            </Badge>
          )}
        </div>

        {data && !data.totpEnabled && (
          <>
            <p className="text-muted-foreground text-sm">{t("totp.why")}</p>
            {!setup.data ? (
              <Button
                className="self-start"
                loading={setup.isPending}
                onClick={() => setup.mutate({})}
              >
                <ShieldCheck weight="duotone" />
                {t("totp.start")}
              </Button>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-sm">{t("totp.scan")}</p>
                <QrCode value={setup.data.otpauthUrl} label={t("totp.qr")} />
                <code className="bg-surface-warm rounded-small px-3 py-2 font-mono text-sm break-all">
                  {setup.data.secret}
                </code>
                <a className="text-accent-text text-sm underline" href={setup.data.otpauthUrl}>
                  {t("totp.open")}
                </a>
                <form
                  ref={refused.form}
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    enable.mutate(
                      { body: { code } },
                      {
                        onSuccess: (result) => {
                          setCodes(result.recoveryCodes);
                          setCode("");
                          setup.reset();
                        },
                      },
                    );
                  }}
                >
                  <Input
                    id="totp-code"
                    {...codeField.control}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="123456"
                    aria-label={t("totp.code")}
                    className="w-32 font-mono"
                  />
                  <Button type="submit" disabled={!/^\d{6}$/.test(code)} loading={enable.isPending}>
                    <Check weight="bold" aria-hidden="true" />
                    {t("totp.enable")}
                  </Button>
                </form>
                {codeField.error}
                {refused.rest && <ProblemNotice problem={refused.rest} />}
              </div>
            )}
            <FailureNotice error={setup.error} />
          </>
        )}

        {data?.totpEnabled && (
          <>
            <p className="text-muted-foreground text-sm">
              {t("codes.left", { count: data.recoveryCodesLeft })}
            </p>
            {open && data.stepUpUntil ? (
              <p className="text-sm">
                {t("stepUp.open", {
                  time: format.dateTime(new Date(data.stepUpUntil), {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">{t("stepUp.title")}</h3>
                <StepUpForm />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!open}
                loading={regenerate.isPending}
                onClick={() =>
                  regenerate.mutate({}, { onSuccess: (result) => setCodes(result.recoveryCodes) })
                }
              >
                <ArrowCounterClockwise weight="bold" aria-hidden="true" />
                {t("codes.regenerate")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!open}
                loading={disable.isPending}
                onClick={async () => {
                  const confirmed = await confirmDialog({
                    title: t("totp.disableConfirm"),
                    description: t("totp.disableConfirmText"),
                    confirmLabel: t("totp.disable"),
                    destructive: true,
                  });
                  if (confirmed) disable.mutate({});
                }}
              >
                <Trash weight="bold" aria-hidden="true" />
                {t("totp.disable")}
              </Button>
            </div>
            <FailureNotice error={regenerate.error ?? disable.error} />
          </>
        )}
      </section>
    </div>
  );
}
