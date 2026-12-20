"use client";

import { searchFontsOptions } from "@mosaic/api-client";
import { Input } from "@mosaic/ui/components/ui/input";
import { TextAa } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useId, useState } from "react";

export function FontField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (family: string) => void;
}) {
  const list = useId();
  const [touched, setTouched] = useState(false);
  const query = useDeferredValue(value.trim());
  // fonts are not requested until the field is focused
  const found = useQuery({
    ...searchFontsOptions({ query: { query } }),
    enabled: touched,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex items-center gap-1.5">
        <TextAa weight="duotone" className="size-4" aria-hidden="true" />
        {label}
      </span>
      <Input
        list={list}
        value={value}
        maxLength={60}
        onFocus={() => setTouched(true)}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={list}>
        {found.data?.fonts.map((font) => (
          <option key={font.family} value={font.family} />
        ))}
      </datalist>
    </label>
  );
}
