"use client";

import {
  createLoginChallengeMutation,
  pollLoginChallengeMutation,
  signInFromMiniAppMutation,
} from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import {
  initialLoginState,
  type LoginState,
  loginReducer,
  readMiniAppInitData,
} from "./login-state";

const POLL_EVERY_MS = 1_500;
// give up only after three failed polls in a row
const MAX_LOST_POLLS = 3;
const REDIRECT_DELAY_MS = 1_100;

export interface LoginFlow {
  state: LoginState;
  start(): void;
  cancel(): void;
}

export function useLoginFlow(): LoginFlow {
  const router = useRouter();
  const [state, dispatch] = useReducer(loginReducer, initialLoginState);
  const create = useMutation({ ...createLoginChallengeMutation(), meta: OWN_FEEDBACK });
  const poll = useMutation({ ...pollLoginChallengeMutation(), meta: OWN_FEEDBACK });
  const miniApp = useMutation({ ...signInFromMiniAppMutation(), meta: OWN_FEEDBACK });

  const start = useCallback(() => {
    dispatch({ type: "start" });
    create.mutate(
      {},
      {
        onSuccess: (challenge) =>
          dispatch({
            type: "created",
            challenge: { ...challenge, expiresAt: new Date(challenge.expiresAt).getTime() },
          }),
        onError: (error) => dispatch({ type: "failed", problem: toProblem(error) }),
      },
    );
  }, [create]);

  // polling: one request at a time, a new one only after the previous settled
  const waitingId = state.kind === "waiting" ? state.id : null;
  const waitingSecret = state.kind === "waiting" ? state.secret : null;
  const waitingExpiry = state.kind === "waiting" ? state.expiresAt : null;
  const pollRef = useRef(poll.mutateAsync);
  pollRef.current = poll.mutateAsync;
  useEffect(() => {
    if (waitingId === null || waitingSecret === null || waitingExpiry === null) return;
    const run = { cancelled: false };
    let lost = 0;
    const loop = async (): Promise<void> => {
      while (!run.cancelled) {
        try {
          const result = await pollRef.current({
            path: { id: waitingId },
            body: { secret: waitingSecret },
          });
          lost = 0;
          if (result.status === "opened" && !run.cancelled) dispatch({ type: "opened" });
          if (result.status === "confirmed") {
            if (!run.cancelled) dispatch({ type: "confirmed" });
            return;
          }
        } catch (error: unknown) {
          const problem = toProblem(error);
          if (problem.code !== "NETWORK" || (lost += 1) >= MAX_LOST_POLLS) {
            if (!run.cancelled) dispatch({ type: "failed", problem });
            return;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, POLL_EVERY_MS));
      }
    };
    void loop();
    const expiry = setTimeout(
      () => dispatch({ type: "failed", problem: { code: "LOGIN_CHALLENGE_EXPIRED" } }),
      Math.max(0, waitingExpiry - Date.now()),
    );
    return () => {
      run.cancelled = true;
      clearTimeout(expiry);
    };
  }, [waitingId, waitingSecret, waitingExpiry]);

  // show success for a moment before opening the hub
  useEffect(() => {
    if (state.kind !== "confirmed") return;
    const timer = setTimeout(() => {
      router.replace("/");
      router.refresh();
    }, REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state.kind, router]);

  // in the Mini App Telegram has already verified the owner
  const miniAppRef = useRef(miniApp.mutate);
  miniAppRef.current = miniApp.mutate;
  useEffect(() => {
    const initData = readMiniAppInitData(window.location.hash);
    if (initData === null) return;
    dispatch({ type: "miniapp" });
    miniAppRef.current(
      { body: { initData } },
      {
        onSuccess: () => dispatch({ type: "confirmed" }),
        onError: (error) => dispatch({ type: "failed", problem: toProblem(error) }),
      },
    );
  }, []);

  const cancel = useCallback(() => dispatch({ type: "reset" }), []);
  return { state, start, cancel };
}
