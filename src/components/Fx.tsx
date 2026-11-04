"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Crosshair, Dices, Home, Menu, MessageSquare } from "lucide-react";
import { OPEN_MENU_EVENT } from "./Navbar";
import { cn } from "@/lib/utils";

/** Thin amber bar at the top showing how far down the page you are. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 40, restDelta: 0.001 });
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  return <motion.div aria-hidden style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-gradient-to-r from-accent via-accent to-heat shadow-[0_0_12px_rgba(255,178,28,.7)]" />;
}

/** Hit-marker on every tap / click, like landing a shot. Pure DOM, no layout cost. */
export function HitMarkers() {
  const reduce = useReducedMotion();
  const [hits, setHits] = useState<{ id: number; x: number; y: number; head: boolean }[]>([]);
  const n = useRef(0);
  useEffect(() => {
    if (reduce) return;
    const on = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [data-no-hit]")) return;
      const id = ++n.current;
      const head = !!t?.closest("button, a");
      setHits((h) => [...h.slice(-5), { id, x: e.clientX, y: e.clientY, head }]);
      setTimeout(() => setHits((h) => h.filter((x) => x.id !== id)), 420);
    };
    window.addEventListener("pointerdown", on, { passive: true });
    return () => window.removeEventListener("pointerdown", on);
  }, [reduce]);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {hits.map((h) => (
        <svg key={h.id} width="34" height="34" viewBox="0 0 34 34" className="absolute animate-hit" style={{ left: h.x - 17, top: h.y - 17 }}>
          <g stroke={h.head ? "rgb(255 95 87)" : "white"} strokeWidth="2.5" strokeLinecap="round">
            <path d="M6 6l7 7M28 6l-7 7M6 28l7-7M28 28l-7-7" />
          </g>
        </svg>
      ))}
    </div>
  );
}

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/loadouts", label: "Loadouts", icon: Crosshair },
  { href: "/generator", label: "Generate", icon: Dices },
  { href: "/posts", label: "Posts", icon: MessageSquare },
];

/** Thumb-reach tab bar on phones and small tablets. */
export function MobileTabBar() {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  return (
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {TABS.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} className={cn("relative flex flex-col items-center justify-center gap-1 font-display text-[11px] font-bold uppercase tracking-[.1em]", active ? "text-accent" : "text-muted")}>
              {active && <motion.span layoutId="tab-active" className="absolute inset-x-3 top-0 h-0.5 bg-accent shadow-[0_0_10px_rgba(255,178,28,.8)]" />}
              <t.icon className="h-5 w-5" />{t.label}
            </Link>
          );
        })}
        <button onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))} className="flex flex-col items-center justify-center gap-1 font-display text-[11px] font-bold uppercase tracking-[.1em] text-muted">
          <Menu className="h-5 w-5" />More
        </button>
      </div>
    </nav>
  );
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$";

/** Text that "decrypts" into place: random glyphs resolving left to right. */
export function Scramble({ text, className, duration = 650, play = true }: { text: string; className?: string; duration?: number; play?: boolean }) {
  const reduce = useReducedMotion();
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (reduce || !play) { setOut(text); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const fixed = Math.floor(p * text.length);
      setOut(text.split("").map((c, i) => (i < fixed || c === " " || c === "-" ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, duration, play, reduce]);
  return <span className={className} aria-label={text}><span aria-hidden>{out}</span></span>;
}

/** Live "kill feed" ticker: entries slide in from the right and fade out, like the in-match feed. */
export function KillFeed({ items }: { items: { who: string; verb: string; what: string }[] }) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (items.length < 2 || reduce) return;
    const t = setInterval(() => setI((x) => x + 1), 2600);
    return () => clearInterval(t);
  }, [items.length, reduce]);
  if (!items.length) return null;
  const shown = [0, 1, 2].map((k) => ({ k: i + k, ...items[(i + k) % items.length] })).slice(0, Math.min(3, items.length));
  return (
    <div className="flex flex-col items-end gap-1.5" aria-label="Latest activity">
      <AnimatePresence initial={false} mode="popLayout">
        {shown.map((e) => (
          <motion.div key={e.k} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="flex max-w-full items-center gap-2 rounded-sm border border-line bg-bg/80 px-3 py-1.5 font-mono text-[12px] backdrop-blur">
            <span className="truncate font-semibold text-accent">{e.who}</span>
            <span className="shrink-0 text-heat">▸ {e.verb}</span>
            <span className="truncate text-fg">{e.what}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
