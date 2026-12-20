import { Icon } from "@mosaic/ui/components/icon";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Lightbulb, TelegramLogo } from "@phosphor-icons/react";
import { type ChangeEvent, useRef, useState } from "react";
import { IMPORT_SOURCES, type ImportSource } from "../import-codes.ts";
import type { Strings } from "./strings.ts";

const SOURCE_ICONS = { keep: Lightbulb, telegram: TelegramLogo } satisfies Record<
  ImportSource,
  unknown
>;

/** The first step: where the file comes from, and the file itself */
export function ImportPicker({
  t,
  onChoose,
}: {
  t: Strings;
  onChoose: (source: ImportSource, file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<ImportSource>("keep");

  const chosen = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onChoose(source, file);
  };

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t.import.source}
        value={source}
        onChange={setSource}
        options={IMPORT_SOURCES.map((value) => ({
          value,
          icon: SOURCE_ICONS[value],
          label: t.import[value],
        }))}
      />
      <p className="text-muted-foreground text-sm leading-relaxed">
        {source === "keep" ? t.import.keepHint : t.import.telegramHint}
      </p>
      <input
        ref={input}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        onChange={chosen}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" size="sm" onClick={() => input.current?.click()}>
          <Icon name="upload-simple" />
          {t.import.choose}
        </Button>
        <p className="text-muted-foreground text-xs">{t.import.limit}</p>
      </div>
    </div>
  );
}
