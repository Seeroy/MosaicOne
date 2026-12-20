import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// in production Caddy routes /api to the api; in dev Next proxies it
const apiOrigin = process.env["API_ORIGIN"] ?? "http://localhost:4000";

// the web clients of Telegram that embed a Mini App
const TELEGRAM_WEB_ORIGINS = [
  "https://web.telegram.org",
  "https://webk.telegram.org",
  "https://webz.telegram.org",
];

const config: NextConfig = {
  output: "standalone",
  // workspace packages live above apps/web, tracing must start at the repo root
  outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)),
  reactStrictMode: true,
  poweredByHeader: false,
  // AGENTS.md is the single agent guide of the repo
  agentRules: false,
  typedRoutes: true,
  // the dev indicator pops up on every navigation, and the page has its own progress bar
  devIndicators: false,
  experimental: {
    // offline, a navigation waits for the network instead of showing the browser error page (ADR-0065)
    useOffline: true,
    // a screen opened in the last half hour reopens without asking the server, so it works offline
    staleTimes: { dynamic: 1800 },
  },
  transpilePackages: [
    "@mosaic/ui",
    "@mosaic/renderer",
    "@mosaic/sdk",
    "@mosaic/api-client",
    "@mosaic/calendar",
    "@mosaic/i18n",
  ],
  async headers() {
    // frames load no address, so an artifact page cannot navigate away; DNS hints are off too (ADR-0055)
    const policy = [
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      // the Mini App opens in a frame of Telegram Web; nothing else may frame the hub
      `frame-ancestors 'self' ${TELEGRAM_WEB_ORIGINS.join(" ")}`,
    ];
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: policy.join("; ") },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // dictation needs the microphone of the page itself, nothing else is asked for
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default createNextIntlPlugin("./src/shared/i18n/request.ts")(config);
