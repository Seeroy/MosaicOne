"use client";

import { LoginConfirmed } from "./LoginConfirmed";
import { LoginFailed } from "./LoginFailed";
import { LoginIdle } from "./LoginIdle";
import { LoginMiniApp } from "./LoginMiniApp";
import { LoginWaiting } from "./LoginWaiting";
import type { LoginFlow } from "./useLoginFlow";

export function LoginBody({ flow }: { flow: LoginFlow }) {
  const { state } = flow;
  switch (state.kind) {
    case "idle":
    case "creating":
      return <LoginIdle busy={state.kind === "creating"} onStart={flow.start} />;
    case "waiting":
      return <LoginWaiting state={state} onCancel={flow.cancel} />;
    case "confirmed":
      return <LoginConfirmed />;
    case "miniapp":
      return <LoginMiniApp />;
    case "failed":
      return <LoginFailed state={state} onRetry={flow.start} />;
    default:
      return state satisfies never;
  }
}
