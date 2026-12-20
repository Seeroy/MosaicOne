"use client";

import { Brain, Eye, Globe, PencilSimple } from "@phosphor-icons/react";
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
} from "@mosaic/ui/components/ui/combobox";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import {
  groupsFor,
  type ModelGroup,
  type ModelItem,
  type ModelValue,
} from "@mosaic/ui/lib/model-options";
import { cn } from "@mosaic/ui/lib/utils";
import { useState } from "react";

export interface ModelComboboxLabels {
  /** shown on the closed control when nothing is chosen */
  placeholder: string;
  search: string;
  empty: string;
  /** the entry that takes the typed text as a model id */
  custom: (query: string) => string;
  vision: string;
  webSearch: string;
  reasoning: string;
}

/** the one model picker of the hub, an id the lists do not know can still be typed in */
export function ModelCombobox({
  groups,
  value,
  onChange,
  labels,
  noneLabel,
  id,
  disabled,
  size = "default",
  className,
  "aria-label": ariaLabel,
}: {
  groups: readonly ModelGroup[];
  value: ModelValue | null;
  onChange: (value: ModelValue | null) => void;
  labels: ModelComboboxLabels;
  /** adds a first entry that clears the choice, such as "as the chat role" */
  noneLabel?: string | undefined;
  id?: string | undefined;
  disabled?: boolean | undefined;
  size?: "default" | "sm";
  className?: string | undefined;
  "aria-label"?: string | undefined;
}) {
  const [query, setQuery] = useState("");
  const options = groupsFor(groups, { query, noneLabel });
  const chosen: ModelItem | null =
    value === null ? null : { key: `${value.providerId}:${value.model}`, kind: "model", ...value };
  const provider = groups.find((group) => group.providerId === value?.providerId)?.label;

  return (
    <Combobox<ModelItem>
      items={options}
      value={chosen}
      inputValue={query}
      // the list is built from the query here, so the component must not narrow it a second time
      filter={null}
      onInputValueChange={(next, details) => {
        // only what the owner types is a query, not the label the component writes back after a choice
        if (details.reason === "input-change" || details.reason === "input-clear") setQuery(next);
      }}
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
      onValueChange={(item) => {
        if (item === null || item.kind === "none") onChange(null);
        else onChange({ providerId: item.providerId, model: item.model });
      }}
      itemToStringLabel={(item) => item.model}
      isItemEqualToValue={(a, b) => a.key === b.key}
      disabled={disabled ?? false}
    >
      <ComboboxTrigger
        id={id}
        aria-label={ariaLabel}
        className={cn(
          buttonVariants({ variant: "outline", size }),
          "min-w-0 justify-between gap-2",
          className,
        )}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          {value === null ? (
            <span className="text-muted-foreground truncate">
              {noneLabel ?? labels.placeholder}
            </span>
          ) : (
            <>
              <span className="truncate font-mono text-[13px]">{value.model}</span>
              {provider && (
                <span className="text-muted-foreground truncate text-xs">{provider}</span>
              )}
            </>
          )}
        </span>
      </ComboboxTrigger>
      <ComboboxContent>
        <ComboboxInput placeholder={labels.search} aria-label={labels.search} />
        <ComboboxEmpty>{labels.empty}</ComboboxEmpty>
        <ComboboxList>
          {(group: (typeof options)[number]) => (
            <ComboboxGroup key={group.value} items={group.items}>
              {group.label !== "" && <ComboboxLabel>{group.label}</ComboboxLabel>}
              <ComboboxCollection>
                {(item: ModelItem) => (
                  <ComboboxItem
                    key={item.key}
                    value={item}
                    className="py-1.5 pointer-coarse:py-2.5"
                  >
                    {item.kind === "custom" && <PencilSimple weight="duotone" aria-hidden="true" />}
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-[13px]",
                        item.kind === "model" && "font-mono",
                      )}
                    >
                      {item.kind === "custom" ? labels.custom(item.model) : item.model}
                    </span>
                    <span className="text-muted-foreground flex shrink-0 gap-1">
                      {item.vision && (
                        <Eye weight="duotone" role="img" aria-label={labels.vision} />
                      )}
                      {item.webSearch && (
                        <Globe weight="duotone" role="img" aria-label={labels.webSearch} />
                      )}
                      {item.reasoning && (
                        <Brain weight="duotone" role="img" aria-label={labels.reasoning} />
                      )}
                    </span>
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
