"use client";

import { ChatsCircle, Plus, SidebarSimple, Sparkle } from "@phosphor-icons/react";
import { LogoMark } from "@mosaic/ui/components/logo";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { InboxBell } from "@/features/notifications/InboxBell";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { AskPanel } from "./AskPanel";
import { CreateDialog } from "./CreateDialog";
import { Crumbs } from "./Crumbs";
import { createKeyOf } from "./header-keys.ts";
import { isChatPath } from "./nav.ts";
import { toggleSidebar } from "./shell-choices.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";

const kbd = "text-meta font-mono text-[11px] max-lg:hidden";

export function Header({ modules }: { modules: readonly ModuleNavItem[] }) {
  const t = useTranslations("header");
  const nav = useTranslations("nav");
  const pathname = usePathname();
  const [asking, setAsking] = useState(false);
  const [creating, setCreating] = useState(false);
  const inChats = isChatPath(pathname);

  useEffect(() => {
    const keys = createKeyOf();
    const onKey = (event: KeyboardEvent): void => {
      const action = keys(event, window.location.pathname);
      if (!action) return;
      event.preventDefault();
      if (action === "ask") setAsking((value) => !value);
      else if (action === "sidebar") toggleSidebar();
      else setCreating(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="bg-background/80 border-border flex h-[52px] min-w-0 items-center gap-1 border-b pr-1.5 pl-3 lg:gap-2 lg:pr-5 lg:pl-6">
      <Link
        href="/"
        aria-label={nav("home")}
        className="rounded-control mr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <LogoMark className="size-7" />
      </Link>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("sidebar")}
        aria-keyshortcuts="["
        title={`${t("sidebar")} · [`}
        className="-ml-3 max-lg:hidden"
        onClick={toggleSidebar}
      >
        <SidebarSimple weight="duotone" />
      </Button>
      <Crumbs modules={modules} />
      {inChats && pathname !== "/chats" && (
        <Link
          href="/chats"
          aria-label={nav("allChats")}
          className="text-muted-foreground hover:bg-surface-warm hover:text-foreground grid size-10 place-items-center rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
        >
          <ChatsCircle weight="duotone" className="size-5" aria-hidden="true" />
        </Link>
      )}
      {!inChats && (
        <Button
          variant="outline"
          aria-label={t("ask")}
          className="max-lg:size-10 max-lg:border-0 max-lg:px-0 lg:h-9 lg:border-transparent lg:bg-accent-soft lg:hover:bg-[color-mix(in_oklab,var(--accent)_24%,transparent)]"
          onClick={() => setAsking(true)}
        >
          <Sparkle weight="duotone" className="text-accent-text max-lg:size-5" />
          <span className="max-lg:hidden">{t("ask")}</span>
          <kbd className={kbd}>⌘J</kbd>
        </Button>
      )}
      <Button
        variant="outline"
        aria-label={t("create.title")}
        className="max-lg:size-10 max-lg:border-0 max-lg:px-0 lg:h-9"
        onClick={() => setCreating(true)}
      >
        <Plus weight="bold" className="max-lg:size-5" />
        <span className="max-lg:hidden">{t("create.title")}</span>
        <kbd className={kbd}>C</kbd>
      </Button>
      <ModuleSlot slot="header.status" className="flex items-center gap-1.5" />
      <ThemeToggle className="max-lg:hidden lg:size-9" />
      <InboxBell />
      <AskPanel open={asking} onOpenChange={setAsking} modules={modules} />
      <CreateDialog open={creating} onOpenChange={setCreating} />
    </header>
  );
}
