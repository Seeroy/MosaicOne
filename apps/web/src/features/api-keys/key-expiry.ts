export const EXPIRY = ["30", "90", "365", "never"] as const;

export type Expiry = (typeof EXPIRY)[number];

export const isExpiry = (value: string): value is Expiry => EXPIRY.some((item) => item === value);
