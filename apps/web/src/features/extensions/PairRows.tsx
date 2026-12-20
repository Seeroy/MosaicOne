"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Plus, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Pair } from "./changes.ts";

/** Values stay hidden */
export function PairRows({
  label,
  addLabel,
  pairs,
  onChange,
}: {
  label: string;
  addLabel: string;
  pairs: readonly Pair[];
  onChange: (pairs: Pair[]) => void;
}) {
  const t = useTranslations("extensions.pairs");
  const set = (id: number, patch: Partial<Pair>): void =>
    onChange(pairs.map((pair) => (pair.id === id ? { ...pair, ...patch } : pair)));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {pairs.map((pair) => (
        <div key={pair.id} className="flex items-center gap-2">
          <Input
            aria-label={t("name")}
            placeholder={t("name")}
            autoComplete="off"
            className="font-mono"
            value={pair.name}
            onChange={(event) => set(pair.id, { name: event.target.value })}
          />
          <Input
            aria-label={t("value")}
            placeholder={t("value")}
            type="password"
            autoComplete="off"
            value={pair.value}
            onChange={(event) => set(pair.id, { value: event.target.value })}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("remove")}
            title={t("remove")}
            onClick={() => onChange(pairs.filter((item) => item.id !== pair.id))}
          >
            <X weight="bold" />
          </Button>
        </div>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() =>
          onChange([
            ...pairs,
            { id: Math.max(0, ...pairs.map((pair) => pair.id)) + 1, name: "", value: "" },
          ])
        }
      >
        <Plus weight="bold" aria-hidden="true" />
        {addLabel}
      </Button>
    </fieldset>
  );
}
