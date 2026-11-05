import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteProvider } from "@/components/SiteProvider";
import { DEFAULT_SITE } from "@/lib/constants";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { HitMarkers, MobileTabBar, ScrollProgress } from "@/components/Fx";
import { LiveBanner } from "@/components/Live";
import { supabasePublic } from "@/lib/supabase/public";
import type { SiteSettings } from "@/lib/types";
import type { ContentMap } from "@/lib/content";

// Self-hosted from @fontsource: no build-time download and no request to Google from visitors' browsers
const display = localFont({
  src: [
    { path: "../../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-600-normal.woff2", weight: "600" },
    { path: "../../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-700-normal.woff2", weight: "700" },
    { path: "../../node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-display", display: "swap",
});
const body = localFont({
  src: [
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-500-normal.woff2", weight: "500" },
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-body", display: "swap",
});
const mono = localFont({
  src: [{ path: "../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2", weight: "500" }],
  variable: "--font-mono", display: "swap",
});

export const revalidate = 60;

async function getContent(): Promise<ContentMap> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return {};
  try {
    const { data } = await supabasePublic().from("site_content").select("key, value");
    return Object.fromEntries(((data as { key: string; value: unknown }[]) ?? []).map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

async function getSite(): Promise<SiteSettings> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return DEFAULT_SITE;
  try {
    // "*" so a column added by a newer schema.sql can't break the whole site before it's run
    const { data } = await supabasePublic().from("site_settings").select("*").eq("id", 1).maybeSingle();
    return { ...DEFAULT_SITE, ...((data as Partial<SiteSettings>) ?? {}) };
  } catch {
    return DEFAULT_SITE;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: { default: site.name, template: `%s · ${site.name}` },
    description: site.tagline,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    openGraph: { title: site.name, description: site.tagline, type: "website" },
    icons: { icon: "/icon.svg" },
  };
}

export const viewport: Viewport = { themeColor: "#0b0e0a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [site, content] = await Promise.all([getSite(), getContent()]);
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="font-body">
        <SiteProvider value={site} content={content}>
          <AuthProvider>
            <ScrollProgress />
            <Navbar />
            <LiveBanner />
            <main className="min-h-[70dvh]">{children}</main>
            <Footer />
            <MobileTabBar />
            <HitMarkers />
          </AuthProvider>
        </SiteProvider>
        <Toaster theme="dark" position="top-center" toastOptions={{ style: { background: "rgb(27 32 23)", border: "1px solid rgb(44 52 37)", color: "rgb(233 236 221)" } }} />
      </body>
    </html>
  );
}
