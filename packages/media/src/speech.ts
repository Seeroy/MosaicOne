// What of an answer is worth saying aloud, and when the owner wants to hear it (spec 6.8)

/** Above this an answer is too long to listen to: its summary is spoken and the text stays beside it */
export const SPOKEN_LIMIT = 600;

const REQUEST =
  /ответь(?:те)?\s+(?:мне\s+)?(?:голосом|вслух)|голосом\s+ответь|(?:answer|reply)\s+(?:me\s+)?(?:(?:by|with|in)\s+(?:a\s+)?voice|aloud|out\s+loud)/i;

export const asksForVoice = (text: string): boolean => REQUEST.test(text);

export function wantsVoice(
  mode: "never" | "command" | "voice" | "always",
  trigger: { text: string; spoken: boolean },
): boolean {
  switch (mode) {
    case "never":
      return false;
    case "command":
      return asksForVoice(trigger.text);
    case "voice":
      return trigger.spoken || asksForVoice(trigger.text);
    case "always":
      return true;
    default:
      return mode satisfies never;
  }
}

/** Markdown as it should sound: no marks, no code, no addresses */
export function plainForSpeech(markdown: string): string {
  return markdown
    .replaceAll(/```[\s\S]*?(?:```|$)/g, " ")
    .replaceAll(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll(/https?:\/\/\S+/g, " ")
    .replaceAll(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replaceAll(/[*_~`|]+/g, "")
    .replaceAll(/[ \t]+/g, " ")
    .replaceAll(/\s*\n\s*/g, "\n")
    .trim();
}

/** The start of a text up to the end of a sentence, for when no summary could be made */
export function cutAtSentence(text: string, limit: number = SPOKEN_LIMIT): string {
  if (text.length <= limit) return text;
  const head = text.slice(0, limit);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  return end > limit / 3 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(" "))}...`;
}
