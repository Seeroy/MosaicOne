"use client";

import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretUpDown, Moon, SignOut, Sun, UserCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useInBrowser } from "@/shared/hooks/useInBrowser";
import { rowClass } from "./NavLink";
import { useSignedInPerson } from "./useSignedInPerson";

/** The person at the bottom left: who is signed in, and the menu of the account */
export function UserCard({
  collapsed,
  onSignOut,
  signingOut,
}: {
  collapsed: boolean;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const t = useTranslations("nav");
  const login = useTranslations("login");
  const { name, line, avatar } = useSignedInPerson();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useInBrowser();
  const dark = resolvedTheme !== "light";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-tour="nav-account"
        aria-label={`${t("userMenu")}: ${name}`}
        {...(collapsed && { title: name })}
        className={cn(
          rowClass(false),
          "mt-1 h-auto w-full min-w-0 gap-2.5 py-1.5 text-left",
          collapsed ? "justify-center px-0" : "pr-2 pl-1.5",
        )}
      >
        <PersonAvatar name={name} src={avatar} className="size-8 shrink-0" />
        {!collapsed && (
          <>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-foreground truncate text-sm font-medium">{name}</span>
              <span className="text-meta truncate text-xs">{line}</span>
            </span>
            <CaretUpDown weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={collapsed ? "right" : "top"}
        align={collapsed ? "end" : "start"}
        sideOffset={8}
        className="w-60"
      >
        <div className="flex items-center gap-2.5 px-1.5 py-2">
          <PersonAvatar name={name} src={avatar} className="size-9 shrink-0" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-medium">{name}</span>
            <span className="text-meta truncate text-xs">{line}</span>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/settings/account" />}>
          <UserCircle weight="duotone" aria-hidden="true" />
          {t("account")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme(dark ? "light" : "dark")}>
          {dark ? (
            <Sun weight="duotone" aria-hidden="true" />
          ) : (
            <Moon weight="duotone" aria-hidden="true" />
          )}
          {mounted ? (dark ? login("themeLight") : login("themeDark")) : login("theme")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={signingOut} onClick={onSignOut}>
          <SignOut weight="duotone" aria-hidden="true" />
          {t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
