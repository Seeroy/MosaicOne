/** The strings of the module in the language of the page: the hub is Russian first, English second */
export const localeStrings =
  <Strings>(ru: Strings, en: NoInfer<Strings>): (() => Strings) =>
  () =>
    document.documentElement.lang.startsWith("en") ? en : ru;
