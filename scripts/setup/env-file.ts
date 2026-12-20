export type Fills = Record<string, () => string>;

/** Variables with an empty value, e.g. `KEY=` or `KEY=""` */
const isEmpty = (value: string): boolean => value === "" || value === '""' || value === "''";

/** Fills only variables that are empty or absent, so a rerun never rotates a secret */
export function fillEnv(text: string, fills: Fills): { text: string; added: string[] } {
  const added: string[] = [];
  const lines = text.split("\n");
  for (const [name, make] of Object.entries(fills)) {
    const index = lines.findIndex((line) => line.startsWith(`${name}=`));
    const line = index === -1 ? undefined : lines[index];
    if (line !== undefined && !isEmpty(line.slice(name.length + 1).trim())) continue;
    const entry = `${name}=${make()}`;
    if (index === -1) {
      if (lines.at(-1) === "") lines.pop();
      lines.push(entry, "");
    } else {
      lines[index] = entry;
    }
    added.push(name);
  }
  return { text: lines.join("\n"), added };
}
