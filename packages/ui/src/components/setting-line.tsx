import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** A row of a `ListCard`: what is set, a line about it and the control on the right, under it on a narrow screen */
export function SettingLine({
  icon: IconComponent,
  title,
  note,
  htmlFor,
  children,
}: {
  icon: Icon;
  title: string;
  note?: string | undefined;
  /** the control the title names */
  htmlFor?: string | undefined;
  children: ReactNode;
}) {
  const Title = htmlFor === undefined ? "p" : "label";
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3">
      <IconComponent
        weight="duotone"
        className="text-accent-text size-5 shrink-0"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 basis-56">
        <Title
          {...(htmlFor !== undefined && { htmlFor })}
          className="block text-[15px] leading-snug font-medium"
        >
          {title}
        </Title>
        {note !== undefined && (
          <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">{note}</p>
        )}
      </div>
      {children}
    </div>
  );
}
