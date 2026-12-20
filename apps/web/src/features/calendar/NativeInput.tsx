"use client";

import { cn } from "@mosaic/ui/lib/utils";
import type { ComponentProps } from "react";
import { CONTROL } from "./Field";

/** `<input type="date|time|number">` in the style of the other fields */
export function NativeInput({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CONTROL, className)} {...props} />;
}
