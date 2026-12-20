"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { Plugs } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { linesOf } from "@/shared/text/lines";
import { namedPairs, type Pair } from "./changes.ts";
import { PairRows } from "./PairRows";
import { RiskNote } from "./RiskNote";
import { useAddServer } from "./useAddServer.ts";

/** Only the owner can enter a command, the agent cannot */
export function CommandForm({ onAdded }: { onAdded: () => void }) {
  const t = useTranslations("extensions.add");
  const id = useId();
  const [title, setTitle] = useState("");
  const [command, setCommand] = useState("");
  const [args, setArgs] = useState("");
  const [env, setEnv] = useState<Pair[]>([]);
  const add = useAddServer(onAdded);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-title`}>{t("name")}</Label>
          <Input
            id={`${id}-title`}
            autoComplete="off"
            maxLength={100}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-command`}>{t("command")}</Label>
          <Input
            id={`${id}-command`}
            autoComplete="off"
            className="font-mono"
            placeholder="bun"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-args`}>{t("args")}</Label>
        <Textarea
          id={`${id}-args`}
          className="font-mono"
          rows={3}
          placeholder={"x\n--bun\n@acme/mcp-server@1.0.0"}
          value={args}
          onChange={(event) => setArgs(event.target.value)}
        />
      </div>
      <PairRows label={t("env")} addLabel={t("addVariable")} pairs={env} onChange={setEnv} />
      <RiskNote />
      <FailureNotice error={add.error} />
      <Button
        variant="primary"
        className="self-end"
        loading={add.isPending}
        disabled={title.trim() === "" || command.trim() === ""}
        onClick={() =>
          add.mutate({
            body: {
              source: {
                kind: "command",
                title: title.trim(),
                command: command.trim(),
                // one argument per line, so nothing needs quoting
                args: linesOf(args),
                env: namedPairs(env),
              },
            },
          })
        }
      >
        <Plugs weight="bold" aria-hidden="true" />
        {t("connect")}
      </Button>
    </div>
  );
}
