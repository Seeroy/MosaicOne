// words that introduce a user's own text in a log line: title="x", name: x, filename=x
const LABELS =
  "title|name|text|content|body|subject|filename|file|path|query|prompt|caption|description|note|task|email|username|label";

const FILE_NAME =
  /(?:[\w\-()[\]]{1,60} ){0,3}[\w\-.()[\]]{1,80}\.(?:pdf|docx?|xlsx?|pptx?|csv|txt|md|rtf|png|jpe?g|gif|webp|heic|svg|mp[34]|ogg|oga|wav|m4a|zip|rar|7z|ics)\b/gi;

const PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "<email>"],
  // anything quoted may be a title or a sentence of somebody
  [/"[^"\n]*"|«[^»\n]*»|“[^”\n]*”|'[^'\n]*'|`[^`\n]*`/g, "<text>"],
  [new RegExp(`\\b(${LABELS})\\s*[:=]\\s*[^\\n,;)}\\]]+`, "gi"), "$1=<text>"],
  [FILE_NAME, "<file>"],
];

/** The administrator reads lines with no account behind them, so nothing an account typed or stored may stay */
export function scrubForeignContent(text: string): string {
  return PATTERNS.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text,
  );
}
