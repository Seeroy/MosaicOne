import { Injectable } from "@nestjs/common";

// one machine under three names
const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];

function aliasesOf(origin: string): string[] {
  const url = new URL(origin);
  if (!LOOPBACK.includes(url.hostname)) return [origin];
  return LOOPBACK.map((host) => {
    url.hostname = host;
    return url.origin;
  });
}

/** the hub's own address, plus the Mini App's while it is on */
@Injectable()
export class AllowedOrigins {
  private own: string | null = null;
  private aliases: readonly string[] = [];
  private miniApp: string | null = null;

  allowPublic(origin: string): void {
    this.own = origin;
    this.aliases = aliasesOf(origin);
  }

  /** the address the owner is told to open; null before the api knows it */
  address(): string | null {
    return this.own;
  }

  allowMiniApp(origin: string | null): void {
    this.miniApp = origin;
  }

  has(origin: string): boolean {
    return this.aliases.includes(origin) || origin === this.miniApp;
  }
}
