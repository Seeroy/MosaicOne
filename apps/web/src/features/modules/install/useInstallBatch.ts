"use client";

import {
  grantModulePermission,
  installModulePackage,
  trustModulePackage,
} from "@mosaic/api-client";
import { useEffect, useRef, useState } from "react";
import type { Problem } from "@/shared/api/problem";
import { useRefreshModules } from "../useModulePackages";
import { agreedToAll, agreement, confirmationsOf, lacksConsent, promotes } from "./consents.ts";
import {
  type Batch,
  type Choice,
  type Entry,
  NO_CHOICE,
  type Outcome,
  type PackageSource,
  type Phase,
  type ReadyEntry,
} from "./model.ts";
import { type Plan, planInstall } from "./plan.ts";
import { readEntry } from "./read-entry.ts";
import { runBatch, type Step } from "./run.ts";
import { includedAfterReading } from "./versions.ts";

interface Locked {
  problem: Problem;
  answer: (retry: boolean) => void;
}

interface State {
  entries: Entry[];
  choices: ReadonlyMap<string, Choice>;
  duplicates: ReadonlySet<string>;
  outcomes: ReadonlyMap<string, Outcome>;
  phase: Phase;
}

const empty = (): State => ({
  entries: [],
  choices: new Map(),
  duplicates: new Set(),
  outcomes: new Map(),
  phase: "reviewing",
});

export interface InstallBatch extends State {
  plan: Plan;
  /** the packages the button would install */
  ready: number;
  /** included packages with a yes still missing */
  unanswered: Entry[];
  locked: Locked | null;
  choose: (key: string, change: Partial<Choice>) => void;
  /** every package to be installed has every yes and gets what it asks for */
  allAgreed: boolean;
  agreeToAll: (on: boolean) => void;
  start: () => Promise<ReadonlyMap<string, Outcome>>;
  stop: () => void;
  /** reads again whatever did not go in, so every yes is given against the hub as it is now */
  recheck: () => void;
}

export function useInstallBatch(batch: Batch | null): InstallBatch {
  const [state, setState] = useState<State>(empty);
  const [locked, setLocked] = useState<Locked | null>(null);
  const refresh = useRefreshModules();
  const session = useRef(new AbortController());
  const halted = useRef(false);
  const waiting = useRef<Locked | null>(null);
  const sources = useRef(new Map<string, PackageSource>());

  /** `kept`: what the owner had ticked before the files were read again */
  const review = async (
    keys: string[],
    signal: AbortSignal,
    kept: ReadonlyMap<string, boolean>,
    settled: ReadonlySet<string>,
  ): Promise<void> => {
    const read: ReadyEntry[] = [];
    // one at a time: each request carries a whole archive
    for (const key of keys) {
      const source = sources.current.get(key);
      if (!source) continue;
      const entry = await readEntry(key, source, signal);
      if (signal.aborted) return;
      if (entry.kind === "ready") read.push(entry);
      setState((now) => ({
        ...now,
        entries: now.entries.map((other) => (other.key === key ? entry : other)),
      }));
    }
    const { included, duplicates } = includedAfterReading(read, kept, settled);
    setState((now) => ({
      ...now,
      phase: "choosing",
      duplicates,
      choices: new Map([
        ...now.choices,
        ...keys.map((key) => [key, { ...NO_CHOICE, included: included.has(key) }] as const),
      ]),
    }));
  };

  const halt = (): void => {
    halted.current = true;
    waiting.current?.answer(false);
  };

  useEffect(() => {
    if (!batch) return;
    const controller = new AbortController();
    session.current = controller;
    sources.current = new Map(
      batch.sources.map((source, index) => [`${batch.id}-${index}`, source]),
    );
    const keys = [...sources.current.keys()];
    setState({
      ...empty(),
      entries: batch.sources.map((source, index) => ({
        key: `${batch.id}-${index}`,
        fileName: source.name,
        kind: "reading",
      })),
    });
    void review(keys, controller.signal, new Map(), new Set());
    return () => {
      controller.abort();
      // a screen that is gone cannot ask for a code, so nothing more is sent
      halt();
    };
    // the batch alone restarts the reading
  }, [batch]);

  const open = state.entries.filter((entry) => state.outcomes.get(entry.key)?.kind !== "installed");
  const plan = planInstall(
    open.flatMap((entry) =>
      entry.kind === "ready"
        ? [
            {
              ...entry.review,
              key: entry.key,
              included: state.choices.get(entry.key)?.included ?? false,
            },
          ]
        : [],
    ),
  );
  const unanswered = open.filter(
    (entry) =>
      entry.kind === "ready" &&
      plan.order.includes(entry.key) &&
      lacksConsent(entry.review, state.choices.get(entry.key) ?? NO_CHOICE),
  );

  const choose = (key: string, change: Partial<Choice>): void => {
    setState((now) => {
      const choices = new Map(now.choices);
      choices.set(key, { ...(choices.get(key) ?? NO_CHOICE), ...change });
      const chosen = now.entries.find((entry) => entry.key === key);
      if (change.included && chosen?.kind === "ready") {
        // one version of a module goes in, so picking one drops the others
        for (const other of now.entries) {
          if (other.key === key || other.kind !== "ready") continue;
          if (other.review.moduleId !== chosen.review.moduleId) continue;
          choices.set(other.key, { ...(choices.get(other.key) ?? NO_CHOICE), included: false });
        }
      }
      return { ...now, choices };
    });
  };

  const going = open.flatMap((entry) =>
    entry.kind === "ready" && plan.order.includes(entry.key) ? [entry] : [],
  );
  const allAgreed =
    going.length > 0 &&
    going.every((entry) => agreedToAll(entry.review, state.choices.get(entry.key) ?? NO_CHOICE));
  const agreeToAll = (on: boolean): void => {
    for (const { key } of going) choose(key, agreement(state.choices.get(key) ?? NO_CHOICE, on));
  };

  const start = async (): Promise<ReadonlyMap<string, Outcome>> => {
    const steps = plan.order.flatMap((key): Step[] => {
      const entry = open.find((other) => other.key === key);
      const choice = state.choices.get(key) ?? NO_CHOICE;
      if (entry?.kind !== "ready") return [];
      return [
        {
          key,
          moduleId: entry.review.moduleId,
          needs: plan.needs.get(key) ?? [],
          body: {
            archiveBase64: entry.archiveBase64,
            ...confirmationsOf(entry.review, choice),
          },
          promote: promotes(entry.review, choice)
            ? {
                confirmUnsigned: entry.review.signature !== "signed" && choice.confirmTrustUnsigned,
              }
            : null,
          grant: choice.grantAll,
        },
      ];
    });
    const outcomes = new Map(state.outcomes);
    const { signal } = session.current;
    halted.current = false;
    setState((now) => ({ ...now, phase: "running" }));
    await runBatch(steps, {
      install: async (body) => (await installModulePackage({ body, throwOnError: true })).data,
      trust: async (slug, body) =>
        (await trustModulePackage({ path: { slug }, body, throwOnError: true })).data,
      grant: async (slug, grant) =>
        (await grantModulePermission({ path: { slug, grant }, throwOnError: true })).data,
      unlock: (problem) =>
        new Promise<boolean>((resolve) => {
          if (halted.current) return resolve(false);
          const ask: Locked = {
            problem,
            answer: (retry) => {
              waiting.current = null;
              setLocked(null);
              resolve(retry);
            },
          };
          waiting.current = ask;
          setLocked(ask);
        }),
      stopped: () => halted.current,
      report: (key, outcome) => {
        outcomes.set(key, outcome);
        if (signal.aborted) return;
        setState((now) => ({ ...now, outcomes: new Map(outcomes) }));
        if (outcome.kind === "installed") void refresh();
      },
    });
    if (!signal.aborted) setState((now) => ({ ...now, phase: "finished" }));
    await refresh();
    return outcomes;
  };

  const recheck = (): void => {
    const keys = open.map((entry) => entry.key);
    const kept = new Map(
      open.flatMap((entry) =>
        entry.kind === "ready"
          ? [[entry.key, state.choices.get(entry.key)?.included ?? false] as const]
          : [],
      ),
    );
    const settled = new Set(
      state.entries.flatMap((entry) =>
        entry.kind === "ready" && !keys.includes(entry.key) ? [entry.review.moduleId] : [],
      ),
    );
    setState((now) => ({
      ...now,
      phase: "reviewing",
      entries: now.entries.map((entry) =>
        keys.includes(entry.key)
          ? { key: entry.key, fileName: entry.fileName, kind: "reading" }
          : entry,
      ),
      outcomes: new Map([...now.outcomes].filter(([key]) => !keys.includes(key))),
    }));
    void review(keys, session.current.signal, kept, settled);
  };

  return {
    ...state,
    plan,
    ready: plan.order.length,
    unanswered,
    locked,
    choose,
    allAgreed,
    agreeToAll,
    start,
    stop: halt,
    recheck,
  };
}
