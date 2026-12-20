/** A user agent without its version numbers: a browser that updated itself is the same device */
export const deviceSignature = (userAgent: string): string =>
  userAgent.replaceAll(/\d+(?:[._]\d+)*/g, "").toLowerCase();
