"use client";

import { useTranslations } from "next-intl";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { toProblem } from "@/shared/api/problem";
import { useMainButton, useMiniApp } from "@/shared/telegram/useMiniApp";
import { mainDraftOf } from "./main-draft.ts";
import { useModuleDrafts } from "./useModuleDrafts";
import { ModuleDraftCard } from "./ModuleDraftCard";

export type State = ReturnType<typeof useModuleDrafts>;

/** Nothing here is written yet */
export function ModuleDraftList({
  mainButton = false,
}: {
  /** only one list per screen may use the Mini App main button */
  mainButton?: boolean;
}) {
  const t = useTranslations("moduleDrafts");
  const state = useModuleDrafts();
  const inMiniApp = useMiniApp() !== null;
  const main = mainButton && inMiniApp ? mainDraftOf(state.drafts) : null;
  useMainButton(
    main === null
      ? null
      : {
          text: `${main.kind === "entity" ? t("save") : t("confirm")}: ${main.title}`,
          loading: state.busy === main.id,
          onClick: () => void state.decide(main.id, true),
        },
  );
  if (state.error) return <ProblemNotice problem={toProblem(state.error)} />;
  if (state.drafts.length === 0) return null;
  return (
    <section aria-label={t("title")} className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {state.drafts.map((draft) => (
          <li key={draft.id}>
            <ModuleDraftCard draft={draft} state={state} mainButton={draft.id === main?.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
