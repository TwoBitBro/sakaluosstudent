import type { NextConfig } from "next";

const staticExport = process.env.STATIC_EXPORT === "1";

const scriptSources = process.env.NODE_ENV === "production"
  ? "'self' 'unsafe-inline'"
  : "'self' 'unsafe-inline' 'unsafe-eval'";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  `script-src ${scriptSources}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co wss://generativelanguage.googleapis.com https://www.googleapis.com",
  "media-src 'self' blob:",
  "frame-src 'self' blob:",
  "worker-src 'self' blob:",
  "form-action 'self'",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  ...(staticExport
    ? {
        output: "export",
        pageExtensions: ["tsx"],
      }
    : {
        poweredByHeader: false,
        pageExtensions: ["tsx", "api.ts"],
        headers: async () => [
          {
            source: "/(.*)",
            headers: [
              { key: "Content-Security-Policy", value: contentSecurityPolicy },
              { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
              { key: "X-Content-Type-Options", value: "nosniff" },
              { key: "X-Frame-Options", value: "DENY" },
              { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
              { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
              { key: "X-XSS-Protection", value: "0" },
            ],
          },
        ],
      }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
