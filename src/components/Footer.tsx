"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, useNav } from "./Navbar";
import { useContent, useSite } from "./SiteProvider";
import { safeHttpUrl } from "@/lib/utils";

export function Footer() {
  const pathname = usePathname();
  const site = useSite();
  const nav = useNav();
  const content = useContent();
  if (pathname.startsWith("/admin")) return null;
  const discord = safeHttpUrl(site.discord_url);
  return (
    <footer className="mt-24 border-t border-line">
      <div className="wrap grid gap-10 py-12 md:grid-cols-[1.4fr_2fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5"><Logo className="h-8 w-8" /><span className="font-display text-xl font-extrabold uppercase">{site.name}</span></div>
          <p className="max-w-sm text-sm text-muted">{site.tagline}</p>
          {discord && <a href={discord} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent hover:underline">Join our Discord →</a>}
        </div>
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Footer">
          {nav.map((n) => <Link key={n.href} href={n.href} className="text-sm text-muted hover:text-fg">{n.label}</Link>)}
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="wrap py-5 text-xs text-muted">{content.text("footer.disclaimer")}</p>
      </div>
    </footer>
  );
}
