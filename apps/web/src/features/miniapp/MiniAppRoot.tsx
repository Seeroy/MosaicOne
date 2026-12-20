"use client";

import Script from "next/script";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { MINI_APP_COOKIE } from "@/shared/telegram/paths.ts";
import { MiniAppProvider } from "@/shared/telegram/useMiniApp";
import { getWebApp, type TelegramWebApp } from "@/shared/telegram/webapp.ts";
import { NotInTelegram } from "./NotInTelegram";
import { MiniAppSplash } from "./MiniAppSplash";
import { MiniAppSession } from "./MiniAppSession";
import { MiniAppChrome } from "./MiniAppChrome";

const SDK_URL = "https://telegram.org/js/telegram-web-app.js";

/** Loads the SDK, signs in with `initData`, follows the Telegram color scheme and safe area */
export function MiniAppRoot({
  children,
  outside,
}: {
  children: ReactNode;
  /** shown in a normal browser tab instead of "open from Telegram" */
  outside?: ReactNode;
}) {
  const [app, setApp] = useState<TelegramWebApp | null>(null);
  const [loaded, setLoaded] = useState(false);
  const detect = useCallback((): void => {
    setApp(getWebApp());
    setLoaded(true);
  }, []);
  // the script may already be loaded after a client side remount
  useEffect(() => {
    if (getWebApp()) detect();
  }, [detect]);

  useEffect(() => {
    // session cookie, ends with the Telegram web view
    if (app) document.cookie = `${MINI_APP_COOKIE}=1; path=/; SameSite=Lax`;
  }, [app]);

  const script = (
    <Script src={SDK_URL} strategy="afterInteractive" onReady={detect} onError={detect} />
  );
  if (loaded && app === null && outside !== undefined)
    return (
      <>
        {script}
        {outside}
      </>
    );

  return (
    <>
      {script}
      <div className="flex h-dvh min-h-0 flex-col pt-[var(--tg-safe-top,env(safe-area-inset-top))] pr-[var(--tg-safe-right,env(safe-area-inset-right))] pb-[var(--tg-safe-bottom,env(safe-area-inset-bottom))] pl-[var(--tg-safe-left,env(safe-area-inset-left))] has-[[data-tabbar]]:pb-0">
        {!loaded ? (
          <MiniAppSplash />
        ) : app === null ? (
          <NotInTelegram />
        ) : (
          <MiniAppProvider value={app}>
            <MiniAppChrome app={app} />
            <MiniAppSession app={app}>{children}</MiniAppSession>
          </MiniAppProvider>
        )}
      </div>
    </>
  );
}
