import type { Translate } from "./view.ts";

type Dictionary = Readonly<Record<string, string>>;

function flatten(value: unknown, prefix: string, into: Record<string, string>): void {
  if (typeof value === "string") {
    into[prefix] = value;
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    flatten(child, prefix === "" ? key : `${prefix}.${key}`, into);
  }
}

/** The strings of a module as `locales/<lang>.json` keeps them, nested or flat, as dotted keys */
export function dictionaryOf(json: unknown): Dictionary {
  const into: Record<string, string> = {};
  flatten(json, "", into);
  return into;
}

/** a key the module did not write comes back as itself, visible and harmless */
export function translatorOf(dictionary: Dictionary): Translate {
  return (key, params) => {
    const text = dictionary[key];
    if (text === undefined) return key;
    return params === undefined
      ? text
      : text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
  };
}
