import type { Problem } from "@/shared/api/problem";

interface Challenge {
  id: string;
  code: string;
  secret: string;
  expiresAt: number;
  /** opens the bot with this request, null while the bot is away */
  link: string | null;
  /** the link was opened in the bot, which waits for the code */
  opened: boolean;
}

export type LoginState =
  | { kind: "idle" }
  | { kind: "creating" }
  | ({ kind: "waiting" } & Challenge)
  | { kind: "confirmed" }
  | { kind: "miniapp" }
  | { kind: "failed"; problem: Problem };

export type LoginAction =
  | { type: "start" }
  | { type: "created"; challenge: Omit<Challenge, "opened"> }
  | { type: "opened" }
  | { type: "confirmed" }
  | { type: "miniapp" }
  | { type: "failed"; problem: Problem }
  | { type: "reset" };

export const initialLoginState: LoginState = { kind: "idle" };

/** Actions that do not fit the current state are ignored */
export function loginReducer(state: LoginState, action: LoginAction): LoginState {
  switch (action.type) {
    case "start":
      return state.kind === "idle" || state.kind === "failed" ? { kind: "creating" } : state;
    case "created":
      return state.kind === "creating"
        ? { kind: "waiting", ...action.challenge, opened: false }
        : state;
    case "opened":
      return state.kind === "waiting" && !state.opened ? { ...state, opened: true } : state;
    case "confirmed":
      return state.kind === "waiting" || state.kind === "miniapp" ? { kind: "confirmed" } : state;
    case "miniapp":
      return state.kind === "idle" ? { kind: "miniapp" } : state;
    case "failed":
      return state.kind === "confirmed" ? state : { kind: "failed", problem: action.problem };
    case "reset":
      return state.kind === "confirmed" ? state : initialLoginState;
    default:
      return action satisfies never;
  }
}

/** mm:ss, never negative */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
}

/** Mini App passes signed data in the URL hash, empty outside Telegram */
export function readMiniAppInitData(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("tgWebAppData");
  return value && value.length > 0 ? value : null;
}
