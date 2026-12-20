import { cn } from "@mosaic/ui/lib/utils";

/** One cell of `FloatingTabBar`; it stands above the sliding mark */
export const tabClass = (active: boolean): string =>
  cn(
    "relative flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    active ? "text-accent-text font-medium" : "text-muted-foreground",
  );
