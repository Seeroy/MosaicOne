import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** A hero card over a photo; the scrim grows with the text, so any picture leaves it readable (GUIDELINES 5.26) */
export function PhotoHero({
  src,
  alt = "",
  eyebrow,
  title,
  actions,
  placeholder,
  children,
  className,
}: {
  /** without it the hero is a warm card with `placeholder` in the middle */
  src?: string | undefined;
  alt?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  /** buttons in the top corner */
  actions?: ReactNode;
  placeholder?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const photo = src !== undefined;
  return (
    <section
      className={cn(
        "relative isolate flex min-h-60 flex-col justify-end overflow-hidden rounded-[calc(var(--r-card)+6px)] shadow-(--elev-card) sm:min-h-72",
        photo ? "text-on-photo bg-scrim" : "bg-surface-warm text-foreground",
        className,
      )}
    >
      {photo ? (
        <img src={src} alt={alt} className="absolute inset-0 -z-10 size-full object-cover" />
      ) : (
        <div
          aria-hidden="true"
          className="text-meta absolute inset-0 -z-10 grid place-items-center bg-(image:--card-img) pb-12"
        >
          {placeholder}
        </div>
      )}
      {actions !== undefined && (
        <div className="text-foreground absolute top-3 right-3 flex gap-2">{actions}</div>
      )}
      <div
        className={cn(
          "flex flex-col items-start gap-1.5 p-5 pt-20",
          photo &&
            "bg-[linear-gradient(to_top,color-mix(in_oklab,var(--scrim)_88%,transparent),color-mix(in_oklab,var(--scrim)_64%,transparent)_calc(100%-5rem),transparent)]",
        )}
      >
        {eyebrow !== undefined && (
          <p className={cn("text-[12.5px]", photo ? "opacity-90" : "text-muted-foreground")}>
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl leading-tight font-semibold text-balance sm:text-3xl">{title}</h2>
        {children}
      </div>
    </section>
  );
}
