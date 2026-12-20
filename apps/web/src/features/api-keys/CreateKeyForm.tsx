"use client";

import {
  createApiTokenMutation,
  listApiTokenSectionsOptions,
  listApiTokensQueryKey,
  listModulePackagesOptions,
} from "@mosaic/api-client";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { DialogDescription, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import { CalendarBlank, Key, Warning, Plus } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpForm } from "@/features/security/StepUpForm";
import { moduleIcon } from "@/features/shell/useModuleNav";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { PermissionTable } from "./PermissionTable";
import { grant, limit, type Permissions } from "./permissions.ts";
import { EXPIRY, type Expiry, isExpiry } from "./key-expiry.ts";

export function CreateKeyForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (secret: string) => void;
}) {
  const t = useTranslations("apiKeys");
  const common = useTranslations("common");
  const locale = useLanguage();
  const client = useQueryClient();
  const sections = useQuery(listApiTokenSectionsOptions());
  const packages = useQuery(listModulePackagesOptions());
  const create = useMutation({ ...createApiTokenMutation(), meta: OWN_FEEDBACK });
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState<Expiry>("90");
  const [mcp, setMcp] = useState(false);
  const [limited, setLimited] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<Permissions>({});

  const list = sections.data?.sections ?? [];
  const modules = packages.data?.packages ?? [];
  const ready =
    name.trim() !== "" && Object.keys(permissions).length > 0 && (!limited || chosen.length > 0);
  const refused = useFieldErrors(create.error, { name: {} });
  const nameField = refused.field("name", "key-name");

  const submit = (): void => {
    create.mutate(
      {
        body: {
          name: name.trim(),
          permissions,
          modules: limited ? chosen : [],
          mcp,
          expiresInDays: expiry === "never" ? null : Number(expiry),
        },
      },
      {
        onSuccess: (created) => {
          void client.invalidateQueries({ queryKey: listApiTokensQueryKey() });
          onCreated(created.secret);
        },
      },
    );
  };

  return (
    <>
      <header className="border-border flex items-start gap-3 border-b px-5 py-4 pr-12">
        <span className="bg-accent-soft text-accent-text rounded-control flex size-10 shrink-0 items-center justify-center">
          <Key weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <DialogTitle className="text-base font-semibold">{t("new")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </div>
      </header>

      {/* the form only groups fields: the footer button sends, Enter does nothing */}
      <form
        ref={refused.form}
        onSubmit={(event) => event.preventDefault()}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4"
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <div className="flex flex-col gap-2">
            <Label htmlFor="key-name">{t("name")}</Label>
            <Input
              id="key-name"
              {...nameField.control}
              value={name}
              maxLength={60}
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
              placeholder={t("namePlaceholder")}
            />
            {nameField.error}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="key-expiry">{t("expiry.label")}</Label>
            <SelectField
              id="key-expiry"
              icon={CalendarBlank}
              placeholder={t("expiry.label")}
              value={expiry}
              onValueChange={(value) => isExpiry(value) && setExpiry(value)}
              options={EXPIRY.map((value) => ({
                value,
                label:
                  value === "never"
                    ? t("expiry.never")
                    : t("expiry.days", { count: Number(value) }),
              }))}
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex flex-1 flex-col gap-0.5">
            <Label htmlFor="key-mcp">{t("dialog.mcp")}</Label>
            <p className="text-muted-foreground text-sm">{t("dialog.mcpHint")}</p>
          </div>
          <Switch id="key-mcp" checked={mcp} onCheckedChange={setMcp} />
        </div>

        <fieldset className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="float-left text-sm font-medium">{t("modules")}</legend>
            <div className="flex items-center gap-2">
              <Label htmlFor="key-limited">{t("dialog.onlyChosen")}</Label>
              <Switch
                id="key-limited"
                checked={limited}
                onCheckedChange={(next) => {
                  setLimited(next);
                  // a module limit without module access grants nothing
                  if (next)
                    setPermissions(grant(list, limit(list, permissions), "modules", "read"));
                }}
              />
            </div>
          </div>
          {!packages.isPending && modules.length === 0 && (
            <p className="text-muted-foreground text-sm">{t("dialog.noModules")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {modules.map((module) => {
              const Glyph = moduleIcon(module.tile.icon);
              const id = `key-module-${module.slug}`;
              const checked = !limited || chosen.includes(module.slug);
              return (
                <label
                  key={module.slug}
                  htmlFor={id}
                  className={cn(
                    "border-border rounded-control flex items-center gap-2 border px-3 py-2 text-sm",
                    limited ? "cursor-pointer" : "opacity-60",
                    limited && checked && "border-primary bg-accent-soft",
                  )}
                >
                  <Checkbox
                    id={id}
                    disabled={!limited}
                    checked={checked}
                    onCheckedChange={(next) =>
                      setChosen((current) =>
                        next === true
                          ? [...current, module.slug]
                          : current.filter((slug) => slug !== module.slug),
                      )
                    }
                  />
                  <Glyph weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
                  {module.name[locale]}
                </label>
              );
            })}
          </div>
          <p className="text-muted-foreground text-xs">
            {t(limited ? "dialog.limitedHint" : "dialog.allHint")}
          </p>
        </fieldset>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("permissions.title")}</h3>
          <p className="text-muted-foreground text-sm">{t("permissions.subtitle")}</p>
          <p className="border-warn/40 bg-warn/10 rounded-control flex gap-2 border p-3 text-sm">
            <Warning
              weight="duotone"
              className="text-warn mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{t("permissions.warning")}</span>
          </p>
          <FailureNotice error={sections.error} />
          <PermissionTable
            sections={list}
            value={permissions}
            limited={limited}
            onChange={setPermissions}
          />
        </div>

        {refused.rest && <ProblemNotice problem={refused.rest} />}
      </form>
      {/* outside the form, the 2FA code is a separate form */}
      {create.isError && toProblem(create.error).code === "STEP_UP_REQUIRED" && (
        <div className="px-5 pb-3">
          <StepUpForm onOpened={() => create.reset()} />
        </div>
      )}

      <footer className="border-border flex justify-end gap-2 border-t px-5 py-3">
        <Button variant="outline" onClick={onClose}>
          {common("cancel")}
        </Button>
        <Button disabled={!ready} loading={create.isPending} onClick={submit}>
          <Plus weight="bold" aria-hidden="true" />
          {t("create")}
        </Button>
      </footer>
    </>
  );
}
