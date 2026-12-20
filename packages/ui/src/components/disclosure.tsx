"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@mosaic/ui/components/ui/accordion";
import type { ReactNode } from "react";

/** One section that folds away, an accordion of a single item */
export function Disclosure({
  title,
  children,
  defaultOpen = false,
  onOpenChange,
  className,
  titleClassName,
  contentClassName,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  titleClassName?: string;
  contentClassName?: string;
}) {
  return (
    <Accordion<string>
      {...(className !== undefined && { className })}
      defaultValue={defaultOpen ? ["only"] : []}
      onValueChange={(value) => onOpenChange?.(value.length > 0)}
    >
      <AccordionItem value="only">
        <AccordionTrigger {...(titleClassName !== undefined && { className: titleClassName })}>
          {title}
        </AccordionTrigger>
        <AccordionContent {...(contentClassName !== undefined && { className: contentClassName })}>
          {children}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
