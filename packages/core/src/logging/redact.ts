// what must never reach a log, in the shapes keys and tokens take here (AGENTS.md rule 4)
const PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bsk-[\w-]{8,}/g, "sk-..."],
  [/\bmo_[A-Za-z0-9]{10,}/g, "mo_..."],
  [/\bBearer\s+[\w.~+/-]+=*/gi, "Bearer ..."],
  // a Telegram bot token: 123456789:AAH..., in Bot API addresses it follows "bot" with no word boundary
  [/(?<!\d)\d{6,}:[\w-]{20,}/g, "<bot-token>"],
  // a password inside an address: redis://:pw@host, postgresql://user:pw@host
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/]*:)[^\s@/]+@/gi, "$1...@"],
  [/([?&](?:key|token|secret|password|api_key|apikey)=)[^&\s]+/gi, "$1..."],
];

export function redact(text: string): string {
  return PATTERNS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text,
  );
}
