import { Input } from "@mosaic/ui/components/ui/input";
import { Hash, X } from "@phosphor-icons/react";
import { useState } from "react";
import type { Strings } from "./strings.ts";

/** The tags of a note: Enter or a comma adds the typed one */
export function TagsField({
  tags,
  onChange,
  t,
}: {
  tags: readonly string[];
  onChange: (tags: string[]) => void;
  t: Strings;
}) {
  const [typed, setTyped] = useState("");
  const add = (): void => {
    const tag = typed
      .replace(/^[#\s]+/, "")
      .trim()
      .toLowerCase();
    if (tag !== "" && !tags.includes(tag)) onChange([...tags, tag]);
    setTyped("");
  };
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
      <Hash weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          aria-label={`${t.removeTag}: ${tag}`}
          onClick={() => onChange(tags.filter((other) => other !== tag))}
          className="bg-accent-soft text-accent-text focus-visible:ring-ring flex items-center gap-1 rounded-full px-2.5 py-1 text-xs outline-none focus-visible:ring-2 pointer-coarse:py-2"
        >
          {tag}
          <X weight="bold" className="size-3" aria-hidden="true" />
        </button>
      ))}
      <Input
        value={typed}
        aria-label={t.addTag}
        placeholder={t.addTag}
        maxLength={30}
        enterKeyHint="done"
        className="w-36"
        onChange={(event) => setTyped(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== ",") return;
          if (event.metaKey || event.ctrlKey) return;
          event.preventDefault();
          add();
        }}
      />
    </div>
  );
}
