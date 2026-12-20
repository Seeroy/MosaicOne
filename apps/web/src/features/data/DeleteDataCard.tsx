"use client";

import { SelectField } from "@mosaic/ui/components/select-field";
import { Trash, CalendarX, PuzzlePiece } from "@phosphor-icons/react";
import { deleteDataMutation, listModuleRegistryOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Segmented } from "@mosaic/ui/components/segmented";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpForm } from "@/features/security/StepUpForm";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { FailureNotice } from "@/shared/errors/FailureNotice";

type Scope = "all" | "module" | "period";

const needsCode = (error: unknown): boolean => toProblem(error).code === "STEP_UP_REQUIRED";

/** Wipes a part of the data; needs a fresh 2FA code */
export function DeleteDataCard() {
  const t = useTranslations("data");
  const locale = useLocale();
  const modules = useQuery(listModuleRegistryOptions());
  const remove = useMutation({ ...deleteDataMutation(), meta: OWN_FEEDBACK });
  const [scope, setScope] = useState<Scope>("module");
  const [slug, setSlug] = useState("");
  const [before, setBefore] = useState("");
  const [word, setWord] = useState("");

  const ready =
    word.trim() !== "" && (scope === "all" || (scope === "module" ? slug !== "" : before !== ""));
  const deleted = remove.data
    ? Object.values(remove.data.deleted).reduce((sum, n) => sum + n, 0)
    : 0;

  return (
    <section
      aria-labelledby="delete-title"
      className="bg-surface-solid rounded-card flex flex-col gap-4 p-5 shadow-sm ring-1 ring-border"
    >
      <h2 id="delete-title" className="text-lg font-semibold">
        {t("delete.title")}
      </h2>
      <p className="text-muted-foreground text-sm">{t("delete.text")}</p>
      <Segmented
        label={t("delete.scope")}
        value={scope}
        onChange={setScope}
        options={[
          { value: "module", icon: PuzzlePiece, label: t("delete.module") },
          { value: "period", icon: CalendarX, label: t("delete.period") },
          { value: "all", icon: Trash, label: t("delete.all") },
        ]}
      />
      {scope === "module" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="del-module">{t("delete.pickModule")}</Label>
          <SelectField
            id="del-module"
            className="max-w-80"
            icon={PuzzlePiece}
            placeholder={t("delete.choose")}
            value={slug || null}
            onValueChange={setSlug}
            options={(modules.data?.modules ?? []).map((item) => ({
              value: item.slug,
              label: item.name[locale === "en" ? "en" : "ru"],
            }))}
          />
        </div>
      )}
      {scope === "period" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="del-before">{t("delete.before")}</Label>
          <Input
            id="del-before"
            type="date"
            className="w-48"
            value={before}
            onChange={(event) => setBefore(event.target.value)}
          />
          <p className="text-meta text-xs">{t("delete.periodHint")}</p>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="del-word">{t("delete.confirm")}</Label>
        <Input
          id="del-word"
          className="w-48"
          value={word}
          onChange={(event) => setWord(event.target.value)}
          autoComplete="off"
        />
      </div>
      <Button
        variant="destructive"
        className="self-start"
        disabled={!ready}
        loading={remove.isPending}
        onClick={() =>
          remove.mutate({
            body:
              scope === "module"
                ? { scope, confirm: word, module: slug }
                : scope === "period"
                  ? {
                      scope,
                      confirm: word,
                      before: new Date(`${before}T00:00:00`),
                    }
                  : { scope, confirm: word },
          })
        }
      >
        <Trash weight="duotone" />
        {t("delete.button")}
      </Button>
      {remove.isSuccess && (
        <p role="status" className="text-sm">
          {t("delete.done", { count: deleted })}
        </p>
      )}
      <FailureNotice error={remove.error} />
      {remove.isError && needsCode(remove.error) && <StepUpForm onOpened={() => remove.reset()} />}
      <p className="text-meta text-xs">{t("delete.backups")}</p>
    </section>
  );
}
