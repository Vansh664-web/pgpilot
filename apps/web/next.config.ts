import type { NextConfig } from "next";

/**
 * Baseline security headers. Next.js sets none of these by itself, and a PG
 * management app is a phishing target, so frame embedding and MIME sniffing
 * are closed here for every route including API responses.
 *
 * CSP is deliberately narrow: script-src is left to Next's own nonce-free
 * inline bootstrap, but frame-ancestors and base-uri are safe to pin.
 */
const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
