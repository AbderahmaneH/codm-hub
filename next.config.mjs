import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const supabaseOrigin = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").origin; } catch { return "https://*.supabase.co"; }
})();
const isDev = process.env.NODE_ENV !== "production";

// Content-Security-Policy: the browser only loads scripts from this site and only talks to
// this site and Supabase, so injected markup can't pull in or send data to anywhere else.
const csp = [
  "default-src 'self'",
  // Next.js needs inline scripts for hydration; 'unsafe-eval' is only for dev hot reload
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseOrigin}`,
  `media-src 'self' blob: ${supabaseOrigin}`,
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin} ${supabaseOrigin.replace(/^https/, "wss")}${isDev ? " ws:" : ""}`,
  "worker-src 'self' blob:",
  // TikTok's embed player, for clips
  "frame-src https://www.tiktok.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A stray package-lock.json in the user folder made Next pick the wrong project root
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  experimental: { optimizePackageImports: ["lucide-react", "framer-motion", "recharts"] },
  // The site uses plain <img>, so the image optimizer (a past source of Next.js security bugs) stays off
  images: { unoptimized: true },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
      ],
    }];
  },
};
export default nextConfig;
