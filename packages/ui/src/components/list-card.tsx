import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** a card whose rows are divided by hairlines */
export function ListCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Card className={cn("divide-border shrink-0 gap-0 divide-y overflow-hidden p-0", className)}>
      {children}
    </Card>
  );
}
