import { dictionaryOf } from "@mosaic/sdk";

type Dictionary = ReturnType<typeof dictionaryOf>;

/** The strings of `locales/` of a package, read once per language */
export function localeDictionary(
  localesDir: string | undefined,
): (locale: string) => Promise<Dictionary> {
  const dictionaries = new Map<string, Promise<Dictionary>>();
  return (locale: string): Promise<Dictionary> => {
    const cached = dictionaries.get(locale);
    if (cached) return cached;
    const loaded = (async () => {
      if (!localesDir || !/^[a-z]{2}$/.test(locale)) return {};
      const file = Bun.file(`${localesDir}/${locale}.json`);
      return (await file.exists()) ? dictionaryOf(await file.json()) : {};
    })();
    dictionaries.set(locale, loaded);
    return loaded;
  };
}
