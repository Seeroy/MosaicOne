/** Fills `{name}` placeholders; a missing value stays visible instead of turning into "undefined" */
export function format(
  template: string,
  values: Record<string, string | number | boolean>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}
