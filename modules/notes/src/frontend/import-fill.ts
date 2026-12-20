/** `{count}` and other numbers put into a string of the locale */
export const fill = (text: string, values: Record<string, number>): string =>
  Object.entries(values).reduce(
    (result, [name, value]) => result.replace(`{${name}}`, String(value)),
    text,
  );
