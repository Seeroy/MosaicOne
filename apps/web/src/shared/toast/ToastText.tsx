"use client";

export function ToastText({
  title,
  description,
}: {
  title: string;
  description?: string | undefined;
}) {
  return (
    <>
      <span className="block text-[15.5px] leading-snug font-medium">{title}</span>
      {description && (
        <span className="text-muted-foreground mt-0.5 line-clamp-3 block text-[13px] leading-snug">
          {description}
        </span>
      )}
    </>
  );
}
