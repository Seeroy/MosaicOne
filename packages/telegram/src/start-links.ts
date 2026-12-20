/** what follows /start when the bot is opened by a link of the hub */
export const LOGIN_PAYLOAD = "login_";
export const JOIN_PAYLOAD = "join_";

/** 16 random bytes in base64url, the secret part of both links */
export const LINK_CODE_PATTERN = "[A-Za-z0-9_-]{22}";
const LINK_CODE = new RegExp(`^${LINK_CODE_PATTERN}$`);

export const newLinkCode = (): string =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");

/** the code after a prefix, null for any other payload */
export const linkCodeOf = (payload: string, prefix: string): string | null => {
  if (!payload.startsWith(prefix)) return null;
  const code = payload.slice(prefix.length);
  return LINK_CODE.test(code) ? code : null;
};

export const botStartLink = (username: string, payload: string): string =>
  `https://t.me/${username}?start=${payload}`;

/** opens the main Mini App of the bot, which gets the payload as `start_param` */
export const miniAppStartLink = (username: string, payload: string): string =>
  `https://t.me/${username}?startapp=${payload}`;
