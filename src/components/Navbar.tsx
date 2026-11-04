"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, LogOut, Menu, User, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useSite } from "./SiteProvider";
import { cn, displayName } from "@/lib/utils";

const NAV = [
  { href: "/loadouts", label: "Loadouts" },
  { href: "/generator", label: "Generator" },
  { href: "/posts", label: "Posts" },
  { href: "/tier-list", label: "Tier list" },
  { href: "/clans", label: "Clans" },
  { href: "/lfg", label: "LFG" },
  { href: "/clips", label: "Clips" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/polls", label: "Polls" },
  { href: "/players", label: "Players" },
  { href: "/team", label: "Team" },
];

/** Main menu. The Players directory only shows when an admin turns it on in Site settings. */
export function useNav() {
  const site = useSite();
  return NAV.filter((n) => n.href !== "/players" || site.show_players);
}

/** Fired by the phone tab bar's Menu button. */
export const OPEN_MENU_EVENT = "codm:open-menu";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="rgb(var(--accent))" strokeWidth="2" />
      <path d="M16 1.5v8M16 22.5v8M1.5 16h8M22.5 16h8" stroke="rgb(var(--accent))" strokeWidth="2" />
      <circle cx="16" cy="16" r="2.4" fill="rgb(var(--heat))" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, isStaff, signOut, loading } = useAuth();
  const site = useSite();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const nav = useNav();

  useEffect(() => { setOpen(false); setMenu(false); }, [pathname]);
  useEffect(() => {
    const on = () => { setOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); };
    window.addEventListener(OPEN_MENU_EVENT, on);
    return () => window.removeEventListener(OPEN_MENU_EVENT, on);
  }, []);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  if (pathname.startsWith("/admin")) return null;

  return (
    <header className={cn("sticky top-0 z-40 border-b transition-colors duration-300", scrolled ? "border-line bg-bg/85 backdrop-blur-md" : "border-transparent bg-transparent")}>
      <div className="wrap flex h-16 items-center gap-4">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <Logo className="h-8 w-8 shrink-0" />
          <span className="truncate font-display text-xl font-extrabold uppercase tracking-wide">{site.name}</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {nav.map((n) => {
            const active = pathname === n.href || pathname.startsWith(n.href + "/");
            return (
              <Link key={n.href} href={n.href} className={cn("relative px-2.5 py-2 font-display text-[13px] font-bold uppercase tracking-[.1em] transition-colors", active ? "text-accent" : "text-muted hover:text-fg")}>
                {n.label}
                {active && <motion.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-[13px] h-0.5 bg-accent" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!loading && !user && (
            <>
              <Link href="/login" className="hidden h-9 items-center px-3 font-display text-sm font-bold uppercase tracking-[.12em] text-muted hover:text-fg sm:inline-flex">Log in</Link>
              <Link href="/signup" className="inline-flex h-9 items-center rounded bg-accent px-4 font-display text-sm font-bold uppercase tracking-[.12em] text-[#1b1300] hover:brightness-110">Sign up</Link>
            </>
          )}
          {user && (
            <div className="relative">
              <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-2 rounded border border-line bg-panel px-2 py-1.5 hover:border-accent/50" aria-expanded={menu} aria-haspopup="menu">
                <span className="grid h-7 w-7 place-items-center rounded-sm bg-accent/15 font-display text-sm font-bold text-accent">{displayName(profile).slice(0, 1).toUpperCase()}</span>
                <span className="hidden max-w-[120px] truncate text-sm font-semibold sm:block">{displayName(profile)}</span>
              </button>
              <AnimatePresence>
                {menu && (
                  <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                    className="absolute right-0 mt-2 w-52 overflow-hidden rounded-md border border-line bg-panel shadow-2xl">
                    <Link role="menuitem" href="/profile" className="flex items-center gap-2 px-4 py-3 text-sm hover:bg-panel2"><User className="h-4 w-4" />My profile</Link>
                    {isStaff && <Link role="menuitem" href="/admin" className="flex items-center gap-2 px-4 py-3 text-sm text-accent hover:bg-panel2"><LayoutDashboard className="h-4 w-4" />Dashboard</Link>}
                    <button role="menuitem" onClick={async () => { await signOut(); router.push("/"); router.refresh(); }} className="flex w-full items-center gap-2 border-t border-line px-4 py-3 text-left text-sm text-muted hover:bg-panel2 hover:text-fg"><LogOut className="h-4 w-4" />Log out</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          <button className="grid h-9 w-9 place-items-center rounded border border-line xl:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-line bg-bg/95 backdrop-blur-md xl:hidden" aria-label="Mobile">
            <div className="wrap grid grid-cols-2 gap-1 py-3">
              {nav.map((n, i) => (
                <motion.div key={n.href} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.025 }}>
                  <Link href={n.href} className={cn("block rounded px-3 py-2.5 font-display text-sm font-bold uppercase tracking-[.1em]", pathname.startsWith(n.href) ? "bg-accent/10 text-accent" : "text-muted hover:bg-panel hover:text-fg")}>{n.label}</Link>
                </motion.div>
              ))}
              {!user && <Link href="/login" className="col-span-2 mt-1 rounded border border-line px-3 py-2.5 text-center font-display text-sm font-bold uppercase tracking-[.1em]">Log in</Link>}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
      {site.announcement && pathname === "/" && (
        <div className="border-t border-accent/20 bg-accent/10">
          <p className="wrap py-2 text-center text-sm text-accent">{site.announcement}</p>
        </div>
      )}
    </header>
  );
}
