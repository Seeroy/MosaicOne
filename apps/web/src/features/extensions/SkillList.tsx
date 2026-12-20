"use client";

import type { AgentSkill } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { GraduationCap, Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddSkillDialog } from "./AddSkillDialog";
import { EmptyList } from "./EmptyList";
import { SkillCard } from "./SkillCard";
import { SkillDialog } from "./SkillDialog";

export function SkillList({ skills, loaded }: { skills: readonly AgentSkill[]; loaded: boolean }) {
  const t = useTranslations("extensions");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <Button variant="primary" className="self-start" onClick={() => setAdding(true)}>
        <Plus weight="bold" aria-hidden="true" />
        {t("add.skill")}
      </Button>
      {loaded && skills.length === 0 && (
        <EmptyList icon={GraduationCap} title={t("skill.empty")} hint={t("skill.emptyHint")} />
      )}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {skills.map((skill) => (
          <SkillCard key={skill.id} skill={skill} onOpen={() => setOpenId(skill.id)} />
        ))}
      </ul>
      <AddSkillDialog open={adding} onClose={() => setAdding(false)} />
      <SkillDialog
        skill={skills.find((skill) => skill.id === openId) ?? null}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
