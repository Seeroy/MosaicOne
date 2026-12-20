import { cn } from "@mosaic/ui/lib/utils";
import type { SVGProps } from "react";

/** The mark follows the theme: stroke is the text colour, the dot is the accent (docs/design/brand) */
export function LogoMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      role="img"
      aria-label="Mosaic One"
      className={cn("size-8", className)}
      {...props}
    >
      <g transform="translate(11.5 32)">
        <path
          d="M6 58V25a17 17 0 0 1 34 0v33M40 25a17 17 0 0 1 34 0v33"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <circle cx="98" cy="7" r="7" fill="var(--accent)" />
      </g>
    </svg>
  );
}

/** Mark, name and the inverse "One" badge; use where there are at least 160 px of width */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-foreground", className)}>
      <LogoMark className="size-9" />
      <span className="text-[22px] leading-none font-semibold tracking-tight">Mosaic</span>
      <span className="rounded-control bg-primary px-2 py-1 text-[17px] leading-none font-bold text-primary-foreground">
        One
      </span>
    </span>
  );
}
