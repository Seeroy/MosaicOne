import { isIP } from "node:net";

function isPrivateV4(ip: string): boolean {
  const [a = 0, b = 0, c = 0] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  );
}

const groupsOf = (part: string | undefined): string[] => (part ? part.split(":") : []);

// IPv6 as eight 16-bit groups, the tail may be written as IPv4; null means the address did not parse
function parseV6(ip: string): number[] | null {
  let text = ip.toLowerCase().split("%")[0] ?? "";
  let tail: number[] = [];
  const dotted = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (dotted) {
    const bytes = dotted.slice(2, 6).map(Number);
    if (bytes.some((byte) => byte > 255)) return null;
    const [a = 0, b = 0, c = 0, d = 0] = bytes;
    tail = [(a << 8) | b, (c << 8) | d];
    const head = dotted[1] ?? "";
    text = head.endsWith("::") ? head : head.slice(0, -1);
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const left = groupsOf(halves[0]);
  const right = groupsOf(halves[1]);
  if ([...left, ...right].some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  const missing = 8 - tail.length - left.length - right.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  return [...left, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...right]
    .map((group) => Number.parseInt(group, 16))
    .concat(tail);
}

const v4From = (high: number, low: number): string =>
  `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;

const zeros = (...values: number[]): boolean => values.every((value) => value === 0);

function isPrivateV6(ip: string): boolean {
  const groups = parseV6(ip);
  // an address that does not parse is treated as dangerous
  if (!groups) return true;
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
  // addresses with an embedded IPv4 are judged by it: ::a.b.c.d, ::ffff:a.b.c.d, ::ffff:0:a.b.c.d, NAT64, 6to4
  if (zeros(g0, g1, g2, g3, g4, g5)) return isPrivateV4(v4From(g6, g7));
  if (zeros(g0, g1, g2, g3, g4) && g5 === 0xffff) return isPrivateV4(v4From(g6, g7));
  if (zeros(g0, g1, g2, g3, g5) && g4 === 0xffff) return isPrivateV4(v4From(g6, g7));
  if (g0 === 0x64 && g1 === 0xff9b && zeros(g2, g3, g4, g5)) return isPrivateV4(v4From(g6, g7));
  if (g0 === 0x2002) return isPrivateV4(v4From(g1, g2));
  return (
    (g0 === 0x64 && g1 === 0xff9b) || // local NAT64
    (g0 === 0x2001 && g1 === 0) || // Teredo, the IPv4 inside is masked
    (g0 === 0x2001 && g1 === 0xdb8) || // documentation
    (g0 === 0x100 && zeros(g1, g2, g3)) || // discard
    (g0 & 0xfe00) === 0xfc00 || // unique local
    (g0 & 0xffc0) === 0xfe80 || // link-local
    (g0 & 0xffc0) === 0xfec0 || // site-local
    (g0 & 0xff00) === 0xff00 // multicast
  );
}

export function isPrivateIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isPrivateV4(ip);
  if (version === 6) return isPrivateV6(ip);
  return true;
}

// only loopback and private ranges can be opened, link local metadata stays closed
function isOwnNetworkV4(ip: string): boolean {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  // the metadata service of Alibaba Cloud sits inside the carrier-grade range
  if (ip === "100.100.100.200") return false;
  return (
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/** Whether an address may be reached under the private address permission */
export function isOwnNetworkIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) return isOwnNetworkV4(ip);
  if (version !== 6) return false;
  const groups = parseV6(ip);
  if (!groups) return false;
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
  if (zeros(g0, g1, g2, g3, g4, g5, g6) && g7 === 1) return true;
  if (zeros(g0, g1, g2, g3, g4) && g5 === 0xffff) return isOwnNetworkV4(v4From(g6, g7));
  // the metadata services of AWS and Google Cloud have unique local addresses
  const metadata = (g0 === 0xfd00 && g1 === 0xec2) || (g0 === 0xfd20 && g1 === 0xce);
  return (g0 & 0xfe00) === 0xfc00 && !metadata;
}
