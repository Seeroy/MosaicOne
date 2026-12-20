import { FolderSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";

/** The project a chat lives in, leading to it */
export function ChatProjectChip({ project }: { project: { id: string; title: string } }) {
  const t = useTranslations("chats");
  return (
    <Link
      href={`/projects/${project.id}`}
      aria-label={`${t("project")}: ${project.title}`}
      className="bg-accent-soft focus-visible:ring-ring flex min-w-0 max-w-44 shrink items-center gap-1.5 rounded-full py-1 pr-3 pl-2.5 text-xs outline-none focus-visible:ring-2 pointer-coarse:py-2"
    >
      <FolderSimple
        weight="duotone"
        className="text-accent-text size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span className="truncate">{project.title}</span>
    </Link>
  );
}
