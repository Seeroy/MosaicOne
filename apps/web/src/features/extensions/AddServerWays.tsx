"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { Books, Link, TerminalWindow } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AddressForm } from "./AddressForm";
import type { Way } from "./AddServerDialog";
import { CommandForm } from "./CommandForm";
import { type RegistryEntry, RegistryEntryForm } from "./RegistryEntryForm";
import { RegistrySearch } from "./RegistrySearch";

export function AddServerWays({ onAdded }: { onAdded: () => void }) {
  const t = useTranslations("extensions.add");
  const [way, setWay] = useState<Way>("registry");
  const [entry, setEntry] = useState<RegistryEntry | null>(null);
  return (
    <>
      <Segmented
        label={t("way")}
        value={way}
        onChange={setWay}
        options={[
          { value: "registry", label: t("registry"), icon: Books },
          { value: "url", label: t("byUrl"), icon: Link },
          { value: "command", label: t("byCommand"), icon: TerminalWindow },
        ]}
      />
      {way === "url" && <AddressForm onAdded={onAdded} />}
      {way === "command" && <CommandForm onAdded={onAdded} />}
      {way === "registry" &&
        (entry ? (
          <RegistryEntryForm entry={entry} onBack={() => setEntry(null)} onAdded={onAdded} />
        ) : (
          <RegistrySearch onPick={setEntry} />
        ))}
    </>
  );
}
