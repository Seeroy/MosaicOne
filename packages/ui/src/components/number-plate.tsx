import { cn } from "@mosaic/ui/lib/utils";

/** A registration number drawn as a plate, light in both looks like the real thing (GUIDELINES 5.27) */
export function NumberPlate({
  value,
  region,
  country,
  size = "md",
  className,
}: {
  value: string;
  /** the part in its own compartment on the right */
  region?: string | undefined;
  /** small letters under the region, such as a country code */
  country?: string | undefined;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "bg-plate text-plate-ink border-plate-ink inline-flex max-w-full items-stretch overflow-hidden rounded-[8px] border-2 font-mono font-semibold whitespace-nowrap uppercase shadow-sm",
        size === "sm" ? "text-sm" : "text-xl",
        className,
      )}
    >
      <span className="flex items-center px-2.5 py-1 tracking-[0.08em] tabular-nums">{value}</span>
      {(region !== undefined || country !== undefined) && (
        <span className="border-plate-ink flex min-w-10 flex-col items-center justify-center border-l-2 px-1.5 leading-none">
          {region !== undefined && <span className="text-[0.82em] tabular-nums">{region}</span>}
          {country !== undefined && (
            <span className="text-[0.5em] font-medium tracking-widest">{country}</span>
          )}
        </span>
      )}
    </span>
  );
}
