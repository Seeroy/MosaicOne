"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { DialogFooter } from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Play } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Problem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

export function CommandForm({
  initial,
  problem,
  busy,
  onRun,
}: {
  initial: string;
  problem: Problem | null;
  busy: boolean;
  onRun: (args: string) => void;
}) {
  const t = useTranslations("moduleCommands");
  const [args, setArgs] = useState(initial);
  const field = useId();
  return (
    <form
      className="flex min-w-0 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onRun(args.trim());
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={field}>{t("args.label")}</Label>
        <Input
          id={field}
          autoFocus
          autoComplete="off"
          maxLength={2000}
          value={args}
          placeholder={t("args.placeholder")}
          onChange={(event) => setArgs(event.target.value)}
        />
      </div>
      {problem && <ProblemNotice problem={problem} />}
      <DialogFooter>
        <Button type="submit" loading={busy}>
          <Play weight="fill" aria-hidden="true" />
          {t("run")}
        </Button>
      </DialogFooter>
    </form>
  );
}
