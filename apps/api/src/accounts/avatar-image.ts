const AVATAR_MIMES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AvatarMime = (typeof AVATAR_MIMES)[number];

// Telegram serves its smallest profile size in a few kilobytes
export const MAX_AVATAR_BYTES = 262_144;

const startsWith = (bytes: Uint8Array, prefix: readonly number[], at = 0): boolean =>
  prefix.every((byte, index) => bytes[at + index] === byte);

/** The type of a picture by its first bytes, never by what the sender says; SVG and anything else is refused */
export function sniffAvatar(bytes: Uint8Array): AvatarMime | null {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_AVATAR_BYTES) return null;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // RIFF....WEBP
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8))
    return "image/webp";
  return null;
}

export const isAvatarMime = (value: string | null): value is AvatarMime =>
  AVATAR_MIMES.some((mime) => mime === value);

export const avatarKey = (userId: string, hash: string): string => `avatars/${userId}/${hash}`;

/** The address the web shows; the hash makes it new when the picture changes, so it can be cached for good */
export const avatarUrl = (userId: string, hash: string | null): string | null =>
  hash === null ? null : `/api/avatars/${userId}?v=${hash}`;
