import { Avatar, AvatarFallback, AvatarImage } from "@mosaic/ui/components/ui/avatar";
import { cn } from "@mosaic/ui/lib/utils";

/** the first letters of the first two words of a name, or a dot when there is no name */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? "").split(/\s+/).filter((word) => word !== "");
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0] ?? "");
  return letters.join("").toUpperCase() || "·";
}

/** a round picture of a person, or their initials when there is no picture or it does not load */
export function PersonAvatar({
  name,
  src,
  className,
}: {
  name: string | null | undefined;
  src?: string | null | undefined;
  /** the size and the text size of the initials come from the class: `size-8 text-sm` */
  className?: string | undefined;
}) {
  return (
    <Avatar className={cn("text-sm", className)}>
      {src && <AvatarImage src={src} alt="" />}
      <AvatarFallback>{initialsOf(name)}</AvatarFallback>
    </Avatar>
  );
}
