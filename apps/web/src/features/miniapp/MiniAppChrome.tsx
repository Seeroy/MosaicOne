"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";
import {
  applyChromeColors,
  colorSchemeOf,
  initMiniApp,
  insetVariables,
  onWebAppEvent,
  safeInsetOf,
  type TelegramWebApp,
} from "@/shared/telegram/webapp.ts";

export function MiniAppChrome({ app }: { app: TelegramWebApp }) {
  const { setTheme } = useTheme();
  useEffect(() => {
    initMiniApp(app);
    const syncTheme = (): void => {
      setTheme(colorSchemeOf(app));
      applyChromeColors(app);
    };
    const syncInset = (): void => {
      const root = document.documentElement;
      for (const [name, value] of Object.entries(insetVariables(safeInsetOf(app))))
        root.style.setProperty(name, value);
    };
    syncTheme();
    syncInset();
    const offs = [
      onWebAppEvent(app, "themeChanged", syncTheme),
      onWebAppEvent(app, "safeAreaChanged", syncInset),
      onWebAppEvent(app, "contentSafeAreaChanged", syncInset),
    ];
    return () => offs.forEach((off) => off());
  }, [app, setTheme]);
  return null;
}
