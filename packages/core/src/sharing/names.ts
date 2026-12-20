export interface NamedAccount {
  id: string;
  displayName: string | null;
  username: string | null;
}

/** how one person of the hub is named to another */
export function accountName({ id, displayName, username }: NamedAccount): string {
  return displayName || (username ? `@${username}` : `#${id.slice(-4)}`);
}

/** the name with what tells two people of one name apart, as one reads it in lists and notices */
export function accountLabel(account: NamedAccount): string {
  const name = accountName(account);
  if (!account.displayName) return name;
  return `${name} (${account.username ? `@${account.username}` : `#${account.id.slice(-4)}`})`;
}

/** a name as a person is called: no invisible, direction or control characters, one space between words */
export function cleanName(text: string, max: number): string {
  return text
    .replace(/\p{Cf}+/gu, "")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export const ACCOUNT_NAME_FIELDS = { id: true, displayName: true, username: true } as const;

const MAX_TITLE = 80;

/** words another person wrote, made safe to stand inside a line of ours */
export function quotable(text: string): string {
  const line = text
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return line.length > MAX_TITLE ? `${line.slice(0, MAX_TITLE - 3)}...` : line;
}
