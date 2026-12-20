import { describe, expect, test } from "bun:test";
import {
  AMBER_COLORS,
  bindBackButton,
  bindMainButton,
  colorSchemeOf,
  getWebApp,
  initMiniApp,
  insetVariables,
  type MainButtonParams,
  onWebAppEvent,
  safeInsetOf,
  type TelegramWebApp,
  type WebAppEvent,
} from "./webapp.ts";

/** A recording WebApp the way Telegram builds it, so the adapter is tested without a browser */
function fakeWebApp(overrides: Partial<TelegramWebApp> = {}) {
  const log: string[] = [];
  const params: MainButtonParams[] = [];
  const listeners = new Map<string, Set<() => void>>();
  const backClicks = new Set<() => void>();
  const mainClicks = new Set<() => void>();
  const app: TelegramWebApp = {
    initData: "user=%7B%7D&hash=abc",
    colorScheme: "dark",
    BackButton: {
      show: () => log.push("back.show"),
      hide: () => log.push("back.hide"),
      onClick: (cb) => backClicks.add(cb),
      offClick: (cb) => backClicks.delete(cb),
    },
    MainButton: {
      setParams: (p) => params.push(p),
      show: () => log.push("main.show"),
      hide: () => log.push("main.hide"),
      showProgress: () => log.push("main.progress"),
      hideProgress: () => log.push("main.progress.hide"),
      onClick: (cb) => mainClicks.add(cb),
      offClick: (cb) => mainClicks.delete(cb),
    },
    ready: () => log.push("ready"),
    expand: () => log.push("expand"),
    setHeaderColor: (c) => log.push(`header:${c}`),
    setBackgroundColor: (c) => log.push(`background:${c}`),
    onEvent: (event: WebAppEvent, cb) => {
      const set = listeners.get(event) ?? new Set();
      set.add(cb);
      listeners.set(event, set);
    },
    offEvent: (event: WebAppEvent, cb) => listeners.get(event)?.delete(cb),
    ...overrides,
  };
  const emit = (event: WebAppEvent): void => listeners.get(event)?.forEach((cb) => cb());
  return { app, log, params, backClicks, mainClicks, listeners, emit };
}

describe("getWebApp", () => {
  test("finds the WebApp on a window that runs inside Telegram", () => {
    const { app } = fakeWebApp();
    expect(getWebApp({ Telegram: { WebApp: app } })).toBe(app);
  });

  test("an empty initData means an ordinary browser tab", () => {
    const { app } = fakeWebApp({ initData: "" });
    expect(getWebApp({ Telegram: { WebApp: app } })).toBeNull();
  });

  test("no Telegram object, or a malformed one, gives null", () => {
    expect(getWebApp({})).toBeNull();
    expect(getWebApp({ Telegram: {} })).toBeNull();
    expect(getWebApp({ Telegram: { WebApp: { initData: "x" } } })).toBeNull();
    expect(getWebApp({ Telegram: "nope" })).toBeNull();
  });
});

describe("theme", () => {
  test("colorScheme maps to the light or dark Amber, anything else is dark", () => {
    expect(colorSchemeOf(fakeWebApp({ colorScheme: "light" }).app)).toBe("light");
    expect(colorSchemeOf(fakeWebApp({ colorScheme: "dark" }).app)).toBe("dark");
  });

  test("init signals ready, expands and paints the header and page in the scheme's background", () => {
    const { app, log } = fakeWebApp({ colorScheme: "light" });
    initMiniApp(app);
    expect(log).toEqual([
      "ready",
      "expand",
      `header:${AMBER_COLORS.light.background}`,
      `background:${AMBER_COLORS.light.background}`,
    ]);
  });

  test("a WebApp without the colour setters (old client) still initialises", () => {
    const { app, log } = fakeWebApp();
    delete app.setHeaderColor;
    delete app.setBackgroundColor;
    initMiniApp(app);
    expect(log).toEqual(["ready", "expand"]);
  });

  test("the app is told when the theme changes, and the subscription can be taken back", () => {
    const { app, emit, listeners } = fakeWebApp();
    let calls = 0;
    const off = onWebAppEvent(app, "themeChanged", () => (calls += 1));
    emit("themeChanged");
    off();
    emit("themeChanged");
    expect(calls).toBe(1);
    expect(listeners.get("themeChanged")?.size).toBe(0);
  });
});

describe("safe area", () => {
  test("system and content insets add up", () => {
    const { app } = fakeWebApp({
      safeAreaInset: { top: 44, bottom: 34, left: 0, right: 0 },
      contentSafeAreaInset: { top: 56, bottom: 0, left: 0, right: 0 },
    });
    expect(safeInsetOf(app)).toEqual({ top: 100, bottom: 34, left: 0, right: 0 });
  });

  test("an old client without insets gives zeros and the variables follow", () => {
    const { app } = fakeWebApp();
    const inset = safeInsetOf(app);
    expect(inset).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
    expect(insetVariables({ ...inset, top: 12 })["--tg-safe-top"]).toBe("12px");
  });
});

describe("BackButton", () => {
  test("shows while bound, calls the handler, hides and unbinds on cleanup", () => {
    const { app, log, backClicks } = fakeWebApp();
    let back = 0;
    const handler = (): void => {
      back += 1;
    };
    const unbind = bindBackButton(app, handler);
    expect(log).toEqual(["back.show"]);
    backClicks.forEach((cb) => cb());
    expect(back).toBe(1);
    unbind();
    expect(log).toEqual(["back.show", "back.hide"]);
    expect(backClicks.size).toBe(0);
  });
});

describe("MainButton", () => {
  test("shows the text in amber with dark text and runs the click", () => {
    const { app, params, mainClicks } = fakeWebApp();
    let saved = 0;
    bindMainButton(app, { text: "Save", onClick: () => (saved += 1) });
    expect(params[0]).toEqual({
      text: "Save",
      color: AMBER_COLORS.dark.accent,
      text_color: "#1a1100",
      is_active: true,
      is_visible: true,
    });
    mainClicks.forEach((cb) => cb());
    expect(saved).toBe(1);
  });

  test("while loading it shows progress, is inactive and ignores taps", () => {
    const { app, params, log, mainClicks } = fakeWebApp();
    let saved = 0;
    bindMainButton(app, { text: "Save", loading: true, onClick: () => (saved += 1) });
    expect(params[0]?.is_active).toBe(false);
    expect(log).toContain("main.progress");
    mainClicks.forEach((cb) => cb());
    expect(saved).toBe(0);
  });

  test("cleanup unbinds the click and hides the button", () => {
    const { app, log, mainClicks } = fakeWebApp({ colorScheme: "light" });
    const unbind = bindMainButton(app, { text: "Save", onClick: () => undefined });
    expect(mainClicks.size).toBe(1);
    unbind();
    expect(mainClicks.size).toBe(0);
    expect(log.at(-1)).toBe("main.hide");
  });
});
