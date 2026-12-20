"use client";

import { Radio as RadioPrimitive } from "@animate-ui/react/primitives/base-ui/radio";
import { RadioGroup as RadioGroupPrimitive } from "@animate-ui/react/primitives/base-ui/radio-group";
import type { Radio as BaseRadio } from "@base-ui/react/radio";
import type { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { cn } from "@mosaic/ui/lib/utils";
import { CheckIcon } from "@phosphor-icons/react";

/** One choice out of a few, arrows move between them */
export function RadioGroup<Value extends string>({
  className,
  ...props
}: BaseRadioGroup.Props<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}

export function Radio<Value extends string>({ className, ...props }: BaseRadio.Root.Props<Value>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio"
      className={cn(
        "border-border-strong data-checked:border-primary focus-visible:ring-ring relative grid size-4.5 shrink-0 cursor-pointer place-items-center rounded-full border outline-none transition-colors motion-reduce:transition-none",
        "after:absolute after:-inset-2 focus-visible:ring-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator
        data-slot="radio-indicator"
        className="bg-primary block size-2.5 rounded-full"
      />
    </RadioPrimitive.Root>
  );
}

/** A choice of a colour: a filled circle, the chosen one gets a tick; the colour comes from the caller */
export function RadioSwatch<Value extends string>({
  className,
  ...props
}: BaseRadio.Root.Props<Value>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-swatch"
      className={cn(
        "focus-visible:ring-ring grid size-8 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 pointer-coarse:size-10",
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator data-slot="radio-indicator" className="grid place-items-center">
        <CheckIcon weight="bold" className="text-primary-foreground size-4" aria-hidden="true" />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  );
}
