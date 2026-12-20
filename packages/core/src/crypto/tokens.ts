/** goes to the client once, stored only as a hash */
export const newToken = (): string =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

export const hashToken = (token: string): string =>
  new Bun.CryptoHasher("sha256").update(token).digest("base64url");
