"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "@mosaic/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-control border text-[13px] font-medium",
    "transition-[background-color,border-color,box-shadow,color] duration-150 outline-none motion-reduce:transition-none",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        // dark text on the amber fill, the glow belongs to this button only
        primary:
          "border-transparent bg-primary text-primary-foreground shadow-(--elev-glow) hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]",
        secondary: "border-border bg-surface-solid text-foreground hover:bg-surface-warm",
        outline: "border-border-strong bg-transparent text-foreground hover:bg-surface-warm",
        ghost:
          "border-transparent bg-transparent text-muted-foreground hover:bg-surface-warm hover:text-foreground",
        destructive:
          "border-transparent bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] text-danger hover:bg-[color-mix(in_oklab,var(--danger)_22%,transparent)]",
        link: "h-auto border-transparent p-0 text-accent-text underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-3.5 pointer-coarse:h-11 pointer-coarse:px-4 pointer-coarse:text-[15px]",
        sm: "h-8 px-3 text-xs pointer-coarse:h-10 pointer-coarse:text-sm",
        lg: "h-11 px-5 text-sm pointer-coarse:h-12 pointer-coarse:text-base",
        "icon-sm":
          "size-8 text-muted-foreground hover:text-foreground pointer-coarse:size-10 [&_svg:not([class*='size-'])]:size-4",
        icon: "size-10 text-muted-foreground hover:text-foreground pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-[19px]",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

export interface ButtonProps
  extends useRender.ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  /** shows a busy state and blocks repeated clicks while a request runs */
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  render,
  disabled,
  ...props
}: ButtonProps) {
  return useRender({
    defaultTagName: "button",
    render,
    props: mergeProps<"button">(
      {
        type: "button",
        className: cn(buttonVariants({ variant, size }), className),
        disabled: disabled || loading,
        "aria-busy": loading || undefined,
      },
      props,
    ),
  });
}
