import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabase = supabaseUrl && URL.canParse(supabaseUrl) ? new URL(supabaseUrl) : null;
const logo = process.env.NEXT_PUBLIC_LOGO_URL;
const logoHost = logo && URL.canParse(logo) ? new URL(logo) : null;
const isDev = process.env.NODE_ENV !== "production";
const isLocal = supabase !== null && ["localhost", "127.0.0.1"].includes(supabase.hostname);
const origin = supabase?.origin ?? "";

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; eval is only needed by the dev server.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${origin} ${logoHost?.origin ?? ""}`,
  "font-src 'self'",
  `connect-src 'self' ${origin} ${origin.replace(/^http/, "ws")}${isDev ? " ws:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [supabase, logoHost]
      .filter((url): url is URL => url !== null)
      .map((url) => ({
        protocol: url.protocol === "http:" ? ("http" as const) : ("https" as const),
        hostname: url.hostname,
        port: url.port,
        pathname: url === supabase ? "/storage/v1/object/**" : "/**",
      })),
    // Only the automated browser tests point Supabase at a loopback address.
    dangerouslyAllowLocalIP: isLocal,
  },
  async headers() {
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
