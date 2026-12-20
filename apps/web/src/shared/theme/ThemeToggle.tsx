"use client";

import { Moon, Sun } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("login");
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useInBrowser();
  const dark = resolvedTheme !== "light";
  // the theme is unknown before mount, so server and client render the same label
  const label = !mounted ? t("theme") : dark ? t("themeLight") : t("themeDark");
  return (
    <Button
      variant="ghost"
      size="icon"
      {...(className !== undefined && { className })}
      aria-label={mounted ? `${t("theme")}: ${label}` : label}
      title={label}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {mounted && (dark ? <Sun weight="duotone" /> : <Moon weight="duotone" />)}
    </Button>
  );
}
