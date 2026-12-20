import { cn } from "@mosaic/ui/lib/utils";
import { encode } from "uqr";

/** One path for all dark modules: a square per module, in module units */
const pathOf = (rows: readonly (readonly boolean[])[]): string =>
  rows.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("");

/** black on white in both themes because scanners need the contrast, the text never leaves the browser */
export function QrCode({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const { data, size } = encode(value, { ecc: "M", border: 3 });
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={cn("size-44 rounded-small bg-white text-black", className)}
    >
      <path d={pathOf(data)} fill="currentColor" />
    </svg>
  );
}
