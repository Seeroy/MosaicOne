/** only PATH is passed on, so the keys and the database address never reach foreign code (ADR-0030) */
export function cleanEnv(
  home: string,
  tmp: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    PATH: process.env["PATH"] ?? "/usr/local/bin:/usr/bin:/bin",
    HOME: home,
    TMPDIR: tmp,
    LANG: "C.UTF-8",
    ...extra,
  };
}
