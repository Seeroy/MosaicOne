"use client";

import { FolderPlus, FolderSimple, Plus, PushPin } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { NewProjectDialog } from "./NewProjectDialog";
import { useProjects } from "./useProjects.ts";
import { HoverItem, HoverList } from "@mosaic/ui/components/hover-list";

const SHOWN = 5;

/** Only a few are shown beside the chats, so they stay visible; the projects screen shows all */
export function ProjectList({
  onNavigate,
  limit = SHOWN,
}: {
  onNavigate?: (() => void) | undefined;
  limit?: number | undefined;
}) {
  const t = useTranslations("projects");
  const pathname = usePathname();
  const router = useRouter();
  const { projects, loading } = useProjects();
  const [all, setAll] = useState(false);
  const [creating, setCreating] = useState(false);
  const shown = all ? projects : projects.slice(0, limit);
  const hidden = projects.length - limit;

  return (
    <section>
      <div className="flex items-center justify-between pt-1.5 pr-1 pl-2.5">
        <h3 className="text-meta text-[11.5px]">{t("title")}</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("new")}
          title={t("new")}
          onClick={() => setCreating(true)}
        >
          <Plus weight="bold" />
        </Button>
      </div>
      {!loading && projects.length === 0 && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="border-border-strong text-muted-foreground hover:bg-surface-warm hover:text-foreground focus-visible:ring-ring rounded-control flex w-full cursor-pointer items-center gap-2.5 border border-dashed px-2.5 py-2 text-left text-xs outline-none focus-visible:ring-2"
        >
          <FolderPlus weight="duotone" className="size-[17px] shrink-0" aria-hidden="true" />
          {t("empty")}
        </button>
      )}
      <HoverList>
        <ul className="flex flex-col gap-0.5" aria-label={t("title")}>
          {shown.map((project) => {
            const href = `/projects/${project.id}` as const;
            const active = pathname === href;
            return (
              <HoverItem key={project.id} id={project.id}>
                <Link
                  href={href}
                  {...(onNavigate && { onClick: onNavigate })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-visible:ring-ring rounded-control flex h-9 items-center gap-2.5 px-2.5 text-[13px] outline-none transition-colors focus-visible:ring-2 pointer-coarse:h-11",
                    active && "bg-accent-soft",
                  )}
                >
                  <FolderSimple
                    weight={active ? "fill" : "duotone"}
                    className="text-accent-text size-[17px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 truncate">{project.title}</span>
                  {project.pinned && (
                    <PushPin
                      weight="fill"
                      className="text-meta size-3 shrink-0"
                      aria-label={t("pinned")}
                    />
                  )}
                  <span className="text-meta font-mono text-[11px]" aria-hidden="true">
                    {project.chatCount}
                  </span>
                </Link>
              </HoverItem>
            );
          })}
        </ul>
      </HoverList>
      {hidden > 0 && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={all}
          onClick={() => setAll((value) => !value)}
          className="w-full justify-start"
        >
          {all ? t("less") : t("more", { count: hidden })}
        </Button>
      )}
      <NewProjectDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(id) => {
          onNavigate?.();
          router.push(`/projects/${id}`);
        }}
      />
    </section>
  );
}
