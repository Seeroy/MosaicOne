"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useState } from "react";

/** Searches only on submit, every query goes to a third party */
export function SearchField({
  label,
  action,
  onSearch,
}: {
  label: string;
  action: string;
  onSearch: (query: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit">
        <MagnifyingGlass weight="regular" aria-hidden="true" />
        {action}
      </Button>
    </form>
  );
}
