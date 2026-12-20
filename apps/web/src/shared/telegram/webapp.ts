// only `getWebApp` reads a global, the rest take the object so tests pass a fake

export type ColorScheme = "light" | "dark";

export interface Inset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface BackButton {
  show(): void;
  hide(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

export interface MainButtonParams {
  text?: string;
  color?: string;
  text_color?: string;
  is_active?: boolean;
  is_visible?: boolean;
}

interface MainButton {
  setParams(params: MainButtonParams): void;
  show(): void;
  hide(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

export type WebAppEvent = "themeChanged" | "safeAreaChanged" | "contentSafeAreaChanged";

interface HapticFeedback {
  impactOccurred(style: "light" | "medium"): void;
  notificationOccurred(type: "success" | "warning" | "error"): void;
}

export interface TelegramWebApp {
  /** signed launch data the api verifies; empty when the script loaded outside Telegram */
  initData: string;
  colorScheme: ColorScheme;
  safeAreaInset?: Inset;
  contentSafeAreaInset?: Inset;
  BackButton: BackButton;
  MainButton: MainButton;
  /** absent in old clients */
  HapticFeedback?: HapticFeedback;
  ready(): void;
  expand(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  onEvent(event: WebAppEvent, callback: () => void): void;
  offEvent(event: WebAppEvent, callback: () => void): void;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const hasFunctions = (value: unknown, names: readonly string[]): boolean =>
  isObject(value) && names.every((name) => typeof value[name] === "function");

function isWebApp(value: unknown): value is TelegramWebApp {
  return (
    isObject(value) &&
    typeof value["initData"] === "string" &&
    hasFunctions(value, ["ready", "expand", "onEvent", "offEvent"]) &&
    hasFunctions(value["BackButton"], ["show", "hide", "onClick", "offClick"]) &&
    hasFunctions(value["MainButton"], ["setParams", "onClick", "offClick"])
  );
}

/** The script defines `Telegram.WebApp` in any browser, only Telegram fills `initData` */
export function getWebApp(win: object = window): TelegramWebApp | null {
  const telegram: unknown = Reflect.get(win, "Telegram");
  const app: unknown = isObject(telegram) ? telegram["WebApp"] : undefined;
  return isWebApp(app) && app.initData !== "" ? app : null;
}

export const colorSchemeOf = (app: TelegramWebApp): ColorScheme =>
  app.colorScheme === "light" ? "light" : "dark";

const ZERO: Inset = { top: 0, bottom: 0, left: 0, right: 0 };

/** System bars plus the Telegram header, as one inset to pad the page with */
export function safeInsetOf(app: TelegramWebApp): Inset {
  const system = app.safeAreaInset ?? ZERO;
  const content = app.contentSafeAreaInset ?? ZERO;
  return {
    top: system.top + content.top,
    bottom: system.bottom + content.bottom,
    left: system.left + content.left,
    right: system.right + content.right,
  };
}

/** Hex, the Bot API accepts nothing else */
export const AMBER_COLORS = {
  dark: { background: "#0a0a0b", accent: "#f5a623" },
  light: { background: "#f7f6f2", accent: "#e8960e" },
} as const satisfies Record<ColorScheme, { background: string; accent: string }>;

const ACCENT_ON = "#1a1100";

export function initMiniApp(app: TelegramWebApp): void {
  app.ready();
  app.expand();
  applyChromeColors(app);
}

export function applyChromeColors(app: TelegramWebApp): void {
  const { background } = AMBER_COLORS[colorSchemeOf(app)];
  app.setHeaderColor?.(background);
  app.setBackgroundColor?.(background);
}

/** Subscribes to a WebApp event; the returned function takes the subscription back */
export function onWebAppEvent(
  app: TelegramWebApp,
  event: WebAppEvent,
  callback: () => void,
): () => void {
  app.onEvent(event, callback);
  return () => app.offEvent(event, callback);
}

/** Shows the native back button while `handler` is bound; hides it again on cleanup */
export function bindBackButton(app: TelegramWebApp, handler: () => void): () => void {
  app.BackButton.onClick(handler);
  app.BackButton.show();
  return () => {
    app.BackButton.offClick(handler);
    app.BackButton.hide();
  };
}

export interface MainButtonBinding {
  text: string;
  onClick: () => void;
  /** a request is running: the button shows its spinner and ignores taps */
  loading?: boolean;
}

/** Amber with dark text, never white on amber */
export function bindMainButton(app: TelegramWebApp, binding: MainButtonBinding): () => void {
  const loading = binding.loading === true;
  const guarded = (): void => {
    if (!loading) binding.onClick();
  };
  app.MainButton.setParams({
    text: binding.text,
    color: AMBER_COLORS[colorSchemeOf(app)].accent,
    text_color: ACCENT_ON,
    is_active: !loading,
    is_visible: true,
  });
  if (loading) app.MainButton.showProgress(false);
  else app.MainButton.hideProgress();
  app.MainButton.onClick(guarded);
  return () => {
    app.MainButton.offClick(guarded);
    app.MainButton.hideProgress();
    app.MainButton.hide();
  };
}

/** CSS custom properties the Mini App frame pads itself with; names match `globals.css` consumers */
export function insetVariables(inset: Inset): Record<string, string> {
  return {
    "--tg-safe-top": `${inset.top}px`,
    "--tg-safe-bottom": `${inset.bottom}px`,
    "--tg-safe-left": `${inset.left}px`,
    "--tg-safe-right": `${inset.right}px`,
  };
}

export type Haptic = "light" | "medium" | "error";

export function haptic(app: TelegramWebApp, kind: Haptic): void {
  if (kind === "error") app.HapticFeedback?.notificationOccurred("error");
  else app.HapticFeedback?.impactOccurred(kind);
}
