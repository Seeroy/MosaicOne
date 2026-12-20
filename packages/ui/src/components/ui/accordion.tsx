"use client";

import { Accordion as AccordionPrimitive } from "@animate-ui/react/primitives/base-ui/accordion";
import type { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretDownIcon } from "@phosphor-icons/react";

export function Accordion<Value extends string>({
  className,
  ...props
}: BaseAccordion.Root.Props<Value>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("flex flex-col gap-1", className)}
      {...props}
    />
  );
}

export function AccordionItem(props: BaseAccordion.Item.Props) {
  return <AccordionPrimitive.Item data-slot="accordion-item" {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: BaseAccordion.Trigger.Props) {
  return (
    <AccordionPrimitive.Header render={<div />}>
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group/accordion focus-visible:ring-ring rounded-small flex min-h-6 w-full cursor-pointer items-center gap-1.5 text-left outline-none focus-visible:ring-2 pointer-coarse:min-h-9",
          className,
        )}
        {...props}
      >
        <CaretDownIcon
          weight="bold"
          className="size-3 shrink-0 -rotate-90 transition-transform group-data-panel-open/accordion:rotate-0 motion-reduce:transition-none"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">{children}</span>
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

/** Takes its height with it as it opens; `className` goes to the content inside */
export function AccordionContent({ className, children, ...props }: BaseAccordion.Panel.Props) {
  return (
    <AccordionPrimitive.Panel data-slot="accordion-content" {...props}>
      <div className={cn("pt-1.5", className)}>{children}</div>
    </AccordionPrimitive.Panel>
  );
}
