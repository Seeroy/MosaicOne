"use client";

import type { AccountRights, AiRole } from "@mosaic/api-client";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import type { ModelValue } from "@mosaic/ui/lib/model-options";
import { Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ModelPicker } from "@/features/ai-settings/ModelPicker";
import { AI_ROLE_KEYS } from "./ai-roles.ts";

type Entry = AccountRights["shared"]["models"][number];

export function AddSharedModel({ onAdd }: { onAdd: (entry: Entry) => void }) {
  const t = useTranslations("rights");
  const [role, setRole] = useState<AiRole["role"]>("chat");
  const [choice, setChoice] = useState<ModelValue | null>(null);
  const add = (): void => {
    if (!choice) return;
    onAdd({ role, providerId: choice.providerId, model: choice.model });
    setChoice(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SelectField
        aria-label={t("fields.role")}
        className="w-44"
        value={role}
        onValueChange={(next) => {
          setRole(AI_ROLE_KEYS.find((item) => item === next) ?? "chat");
          setChoice(null);
        }}
        options={AI_ROLE_KEYS.map((item) => ({ value: item, label: t(`role.${item}`) }))}
      />
      <ModelPicker
        role={role}
        value={choice}
        onChange={setChoice}
        aria-label={t("fields.model")}
        className="min-w-48 flex-1"
      />
      <Button type="button" size="sm" disabled={!choice} onClick={add}>
        <Plus weight="bold" aria-hidden="true" />
        {t("fields.add")}
      </Button>
    </div>
  );
}
