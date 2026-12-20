/** Output of a tool is cut to this many characters before the model sees it */
export const MAX_TOOL_OUTPUT = 12_000;

const PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\bBearer\s+[A-Za-z0-9._~+/-]{16,}=*/gi,
  /\bsk-[A-Za-z0-9_-]{16,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /(?<!\d)\d{6,}:[A-Za-z0-9_-]{30,}\b/g,
  /\bmo_[A-Za-z0-9_-]{20,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{22,}/g,
  /\bAIza[A-Za-z0-9_-]{35}\b/g,
  /\b[sr]k_(?:live|test)_[A-Za-z0-9]{16,}/g,
  /\bxapp-[0-9]-[A-Za-z0-9-]{10,}/g,
  /(?<!\d)\d{8,10}:[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/g,
];

/** the value of a credential header or field, whatever its prefix; the name stays so the text still reads */
const HEADER_VALUE =
  /\b(authorization|x-api-key|api-key|x-auth-token|proxy-authorization)(["']?\s*[:=]\s*["']?)(?:(?:Bearer|Basic|Token)\s+)?[A-Za-z0-9._~+/=-]{16,}/gi;

const MASK = "[hidden]";

/** hides known key shapes and every exact value in `known` (AGENTS.md rule 4) */
export function redactSecrets(text: string, known: readonly string[] = []): string {
  let result = text;
  for (const secret of known) {
    // very short values would eat ordinary words
    if (secret.length >= 8) result = result.replaceAll(secret, MASK);
  }
  for (const pattern of PATTERNS) result = result.replace(pattern, MASK);
  return result.replace(HEADER_VALUE, `$1$2${MASK}`);
}

export function truncateOutput(text: string, limit = MAX_TOOL_OUTPUT): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}\n[output cut: ${text.length - limit} more characters, ask for a narrower result]`;
}

/** The text a tool result becomes for the model: JSON, redacted, then cut */
export function toolResultText(value: unknown, known: readonly string[] = []): string {
  const json = JSON.stringify(value ?? null);
  return truncateOutput(redactSecrets(json ?? "null", known));
}
