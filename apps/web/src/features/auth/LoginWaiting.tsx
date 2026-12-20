"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@mosaic/ui/components/ui/card";
import { Progress } from "@mosaic/ui/components/ui/progress";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { CodeTiles } from "./CodeTiles";
import { LoginBotAway } from "./LoginBotAway";
import { LoginBotLink } from "./LoginBotLink";
import { formatRemaining, type LoginState } from "./login-state";

export function LoginWaiting({
  state,
  onCancel,
}: {
  state: Extract<LoginState, { kind: "waiting" }>;
  onCancel: () => void;
}) {
  const t = useTranslations("login");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(0, state.expiresAt - now);
  const share = Math.min(1, remaining / (5 * 60 * 1000));
  if (state.link === null) return <LoginBotAway onBack={onCancel} />;
  return (
    <>
      <CardHeader>
        <p className="text-meta font-mono text-[11px] tracking-[0.14em] uppercase">
          {t("waitingLabel")}
        </p>
        <CardTitle className="text-[24px]">
          {t(state.opened ? "openedTitle" : "waitingTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 pt-5">
        <CodeTiles code={state.code} done={false} />
        <CardDescription className="text-sm">
          {t(state.opened ? "openedHint" : "waitingHint")}
        </CardDescription>
        <LoginBotLink link={state.link} />
      </CardContent>
      <div className="flex items-center gap-4 px-8 pt-5 pb-7">
        <Progress value={share * 100} className="h-1 flex-1" />
        <span className="text-muted-foreground font-mono text-xs tabular-nums">
          {t("expiresIn", { time: formatRemaining(remaining) })}
        </span>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </>
  );
}
