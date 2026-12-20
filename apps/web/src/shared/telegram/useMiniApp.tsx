"use client";

import { createContext, useCallback, useContext, useEffect, useRef } from "react";
import {
  bindBackButton,
  bindMainButton,
  haptic,
  type Haptic,
  type TelegramWebApp,
} from "./webapp.ts";

const MiniAppContext = createContext<TelegramWebApp | null>(null);

/** null outside Telegram */
export const MiniAppProvider = MiniAppContext.Provider;

export const useMiniApp = (): TelegramWebApp | null => useContext(MiniAppContext);

/** In Telegram it is the Mini App home, without a back button */
export const useMainChatPath = (): "/chat" | "/tma" => (useMiniApp() === null ? "/chat" : "/tma");

/** No-op in the browser, so it can be called unconditionally */
export function useBackButton(handler: (() => void) | null): void {
  const app = useMiniApp();
  useEffect(() => {
    if (!app || !handler) return;
    return bindBackButton(app, handler);
  }, [app, handler]);
}

/** No-op in the browser */
export function useMainButton(
  binding: { text: string; onClick: () => void; loading?: boolean } | null,
): void {
  const app = useMiniApp();
  const onClick = useRef<() => void>(() => undefined);
  onClick.current = binding?.onClick ?? (() => undefined);
  const text = binding?.text ?? null;
  const loading = binding?.loading === true;
  useEffect(() => {
    if (!app || text === null) return;
    // through a ref, so a new closure does not rebind the button
    return bindMainButton(app, { text, loading, onClick: () => onClick.current() });
  }, [app, text, loading]);
}

/** Silent outside the Mini App */
export function useHaptic(): (kind: Haptic) => void {
  const app = useMiniApp();
  return useCallback(
    (kind: Haptic): void => {
      if (app) haptic(app, kind);
    },
    [app],
  );
}
