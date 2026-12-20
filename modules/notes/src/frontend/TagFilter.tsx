import { ToggleChip, ToggleGroup } from "@mosaic/ui/components/ui/toggle";

/** The tags of what is on the shelf; pressing one leaves only its notes, pressing it again lets all back */
export function TagFilter({
  label,
  tags,
  chosen,
  counted,
  onChoose,
}: {
  label: string;
  tags: ReadonlyArray<{ name: string; notes: number }>;
  chosen: string | null;
  /** says how many notes wear each tag */
  counted: boolean;
  onChoose: (name: string | null) => void;
}) {
  return (
    <ToggleGroup<string>
      aria-label={label}
      value={chosen === null ? [] : [chosen]}
      onValueChange={(next) => onChoose(next[0] ?? null)}
    >
      {tags.map(({ name, notes }) => (
        <ToggleChip<string> key={name} value={name}>
          #{name}
          {counted && <span className="font-mono tabular-nums">{notes}</span>}
        </ToggleChip>
      ))}
    </ToggleGroup>
  );
}
