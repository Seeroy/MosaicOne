"use client";

import {
  listSharePeopleOptions,
  listSharesGivenQueryKey,
  offerShareMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Segmented } from "@mosaic/ui/components/segmented";
import { FieldGroup } from "@mosaic/ui/components/field-group";
import { SwitchLine } from "@mosaic/ui/components/switch-line";
import { Eye, PaperPlaneTilt, PencilSimple, UserPlus } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import type { ShareTarget } from "./share-target";

/** The accounts of the hub by name, minus those who already have it or were offered it */
export function SharePeoplePicker({
  target,
  taken,
}: {
  target: ShareTarget;
  /** ids of the people who have access or an offer */
  taken: ReadonlySet<string>;
}) {
  const t = useTranslations("sharing");
  const queryClient = useQueryClient();
  const people = useQuery(listSharePeopleOptions());
  const [chosen, setChosen] = useState<string | null>(null);
  const [level, setLevel] = useState<"read" | "write">("read");
  // off until the owner says so: what is shared goes to the AI provider of whoever reads it
  const [assistant, setAssistant] = useState(false);
  const offer = useMutation({
    ...offerShareMutation(),
    meta: { success: t("dialog.sent"), error: false },
    onSuccess: async () => {
      setChosen(null);
      await queryClient.invalidateQueries({ queryKey: listSharesGivenQueryKey() });
    },
  });
  const free = (people.data?.items ?? []).filter((person) => !taken.has(person.id));

  if (people.isSuccess && free.length === 0) {
    return <p className="text-muted-foreground text-sm">{t("dialog.noPeople")}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {target.writable && (
        <Segmented<"read" | "write">
          label={t("dialog.level")}
          value={level}
          onChange={setLevel}
          options={[
            { value: "read", label: t("dialog.levelRead"), icon: Eye },
            { value: "write", label: t("dialog.levelWrite"), icon: PencilSimple },
          ]}
        />
      )}
      <FieldGroup>
        <SwitchLine
          title={t("assistantTitle")}
          note={t("assistantHint")}
          checked={assistant}
          onChange={setAssistant}
        />
      </FieldGroup>
      <div className="flex items-center gap-2">
        <SelectField
          aria-label={t("dialog.add")}
          icon={UserPlus}
          placeholder={t("dialog.pick")}
          options={free.map((person) => ({ value: person.id, label: person.name }))}
          value={chosen}
          onValueChange={setChosen}
        />
        <Button
          className="shrink-0"
          disabled={chosen === null}
          loading={offer.isPending}
          onClick={() =>
            chosen !== null &&
            offer.mutate({
              body: {
                recipientId: chosen,
                space: target.space,
                kind: target.kind,
                resourceId: target.id,
                assistant,
                level: target.writable ? level : "read",
              },
            })
          }
        >
          <PaperPlaneTilt weight="bold" aria-hidden="true" />
          {t("dialog.send")}
        </Button>
      </div>
      <FailureNotice error={offer.error} />
      <FailureNotice error={people.error} />
    </div>
  );
}
