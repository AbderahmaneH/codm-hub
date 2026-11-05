"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, Crosshair, ExternalLink, FileText, KeyRound, ListOrdered, Menu, Settings, Swords, Trophy, Users, Vote, Wrench, X } from "lucide-react";
import { Logo } from "@/components/Navbar";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

const LINKS = [
  { href: "/admin", label: "Overview", icon: BarChart3 },
  { href: "/admin/codes", label: "Loadout codes", icon: KeyRound },
  { href: "/admin/content", label: "Community posts", icon: Crosshair },
  { href: "/admin/tournaments", label: "Tournaments", icon: Trophy },
  { href: "/admin/polls", label: "Polls", icon: Vote },
  { href: "/admin/tier-list", label: "Tier list", icon: ListOrdered },
  { href: "/admin/weapons", label: "Weapons", icon: Swords },
  { href: "/admin/gunsmith", label: "Gunsmith data", icon: Wrench },
  { href: "/admin/site-content", label: "Site content", icon: FileText, admin: true },
  { href: "/admin/users", label: "Users & roles", icon: Users, admin: true },
  { href: "/admin/settings", label: "Site settings", icon: Settings, admin: true },
];

export function AdminShell({ role, username, children }: { role: Role; username: string; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = LINKS.filter((l) => !l.admin || role === "admin");

  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Dashboard">
      {links.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} onClick={() => setOpen(false)}
            className={cn("relative flex items-center gap-3 rounded px-3 py-2.5 text-sm font-semibold transition-colors", active ? "text-accent" : "text-muted hover:bg-panel2 hover:text-fg")}>
            {active && <motion.span layoutId="admin-active" className="absolute inset-0 rounded border border-accent/30 bg-accent/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
            <l.icon className="relative h-4 w-4" /><span className="relative">{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="admin-shell min-h-[100dvh] lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 hidden h-[100dvh] flex-col gap-6 border-r border-line bg-panel p-4 lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 px-2 pt-1"><Logo className="h-8 w-8" /><span className="font-display text-lg font-extrabold uppercase">Command</span></Link>
        {nav}
        <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4 text-sm">
          <span className="px-2 text-muted">@{username} · <span className="font-semibold uppercase text-accent">{role}</span></span>
          <Link href="/" className="flex items-center gap-2 rounded px-2 py-2 text-muted hover:text-fg"><ExternalLink className="h-4 w-4" />View site</Link>
        </div>
      </aside>

      <div className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="grid h-9 w-9 place-items-center rounded border border-line" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <span className="font-display text-lg font-extrabold uppercase">Command</span>
        <Link href="/" className="ml-auto text-sm text-muted">View site</Link>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: "spring", stiffness: 400, damping: 38 }}
              className="h-full w-72 border-r border-line bg-panel p-4" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between"><span className="font-display text-lg font-extrabold uppercase">Command</span>
                <button onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
              {nav}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="min-w-0 px-4 py-8 sm:px-8">{children}</main>
    </div>
  );
}

export function AdminHeader({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="h-display text-3xl sm:text-4xl">{title}</h1>{children && <p className="mt-2 max-w-2xl text-muted">{children}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button key={t.value} onClick={() => onChange(t.value)}
          className={cn("relative flex shrink-0 items-center gap-2 px-4 py-2.5 font-display text-sm font-bold uppercase tracking-[.1em]", value === t.value ? "text-accent" : "text-muted hover:text-fg")}>
          {t.label}
          {t.count !== undefined && <span className={cn("rounded-sm px-1.5 font-mono text-[11px]", value === t.value ? "bg-accent/15" : "bg-panel2")}>{t.count}</span>}
          {value === t.value && <motion.span layoutId="admin-tab" className="absolute inset-x-0 -bottom-px h-0.5 bg-accent" />}
        </button>
      ))}
    </div>
  );
}

export function AdminOnly({ children }: { children: React.ReactNode }) {
  return <div className="rounded-md border border-line bg-panel p-8 text-center text-muted">{children}</div>;
}
