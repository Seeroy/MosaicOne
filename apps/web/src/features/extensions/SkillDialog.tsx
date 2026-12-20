"use client";

import { type AgentSkill } from "@mosaic/api-client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { SkillDetails } from "./SkillDetails.tsx";

export function SkillDialog({ skill, onClose }: { skill: AgentSkill | null; onClose: () => void }) {
  return (
    <Dialog open={skill !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent tall className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        {skill && (
          <>
            <DialogHeader>
              <DialogTitle className="font-mono">{skill.name}</DialogTitle>
              <DialogDescription>{skill.description}</DialogDescription>
            </DialogHeader>
            <SkillDetails key={skill.id} skill={skill} onClose={onClose} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
