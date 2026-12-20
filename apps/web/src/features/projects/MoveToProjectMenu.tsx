"use client";

import { FolderSimple } from "@phosphor-icons/react";
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { useTranslations } from "next-intl";
import { useProjects } from "./useProjects.ts";

const NONE = "none";

/** Renders nothing without projects */
export function MoveToProjectMenu({
  current,
  onMove,
}: {
  current: string | null;
  onMove: (projectId: string | null) => void;
}) {
  const t = useTranslations("projects");
  const { projects } = useProjects();
  if (projects.length === 0) return null;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <FolderSimple weight="duotone" />
        {t("move")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-72 w-56">
        <DropdownMenuRadioGroup
          value={current ?? NONE}
          onValueChange={(value) => {
            if (typeof value === "string") onMove(value === NONE ? null : value);
          }}
        >
          <DropdownMenuRadioItem value={NONE}>{t("noProject")}</DropdownMenuRadioItem>
          {projects.map((project) => (
            <DropdownMenuRadioItem key={project.id} value={project.id}>
              <span className="truncate">{project.title}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <p className="text-muted-foreground px-1.5 py-1 text-xs">{t("moveHint")}</p>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
