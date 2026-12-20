import { Card } from "@mosaic/ui/components/ui/card";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function MiniAppNotice({
  icon: Glyph,
  title,
  text,
  children,
}: {
  icon: Icon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <Card className="max-w-sm gap-3 p-6 text-center">
        <Glyph weight="duotone" className="text-accent-text mx-auto size-10" aria-hidden="true" />
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="text-muted-foreground text-sm">{text}</p>
        {children}
      </Card>
    </div>
  );
}
