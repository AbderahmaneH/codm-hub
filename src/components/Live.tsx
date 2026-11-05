"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Radio, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

type LiveRow = { id: string; name: string; starts_at: string; host: { tiktok: string | null; ign: string | null; username: string } | null };

const WINDOW_H = 6;
let cache: { at: number; rows: LiveRow[] } | null = null;

/** Site-wide banner while a tournament is being streamed on TikTok (from its start time, for 6 hours). */
export function LiveBanner() {
  const path = usePathname();
  const [rows, setRows] = useState<LiveRow[]>(cache?.rows ?? []);
  const [hidden, setHidden] = useState<string | null>(null);

  useEffect(() => {
    try { setHidden(sessionStorage.getItem("live-hidden")); } catch { /* storage blocked */ }
    if (cache && Date.now() - cache.at < 120_000) return;
    const now = Date.now();
    supabaseBrowser().from("tournaments")
      .select("id, name, starts_at, host:profiles!tournaments_host_id_fkey(tiktok, ign, username)")
      .eq("live_on_tiktok", true).neq("status", "finished")
      .gte("starts_at", new Date(now - WINDOW_H * 3600e3).toISOString())
      .lte("starts_at", new Date(now + 10 * 60e3).toISOString())
      .limit(3)
      .then(({ data }: { data: LiveRow[] | null }) => {
        const live = (data ?? []).filter((r) => r.host?.tiktok);
        cache = { at: Date.now(), rows: live };
        setRows(live);
      });
  }, []);

  const t = rows[0];
  if (path.startsWith("/admin") || !t || hidden === t.id) return null;
  const host = t.host!;
  return (
    <AnimatePresence>
      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="overflow-hidden border-b border-bad/40 bg-gradient-to-r from-bad/25 via-bad/10 to-transparent">
        <div className="wrap flex items-center gap-3 py-2 text-sm">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-bad opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-bad" />
          </span>
          <span className="font-display font-bold uppercase tracking-[.14em] text-bad">Live</span>
          <span className="min-w-0 flex-1 truncate"><b>{t.name}</b><span className="text-muted"> · hosted by {host.ign || host.username}</span></span>
          <a href={`https://www.tiktok.com/@${encodeURIComponent(host.tiktok!)}/live`} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded bg-bad px-3 font-display text-xs font-bold uppercase tracking-[.12em] text-white hover:brightness-110">
            <Radio className="h-3.5 w-3.5" />Watch
          </a>
          <button onClick={() => { setHidden(t.id); try { sessionStorage.setItem("live-hidden", t.id); } catch { /* ignore */ } }} aria-label="Hide live banner" className="shrink-0 p-1 text-muted hover:text-fg"><X className="h-4 w-4" /></button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/** Ticking countdown with digits that roll over, like a match timer. */
export function Countdown({ to, className }: { to: string; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now === null) return null;
  const ms = new Date(to).getTime() - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: "d" }, { v: Math.floor((s % 86400) / 3600), l: "h" },
    { v: Math.floor((s % 3600) / 60), l: "m" }, { v: s % 60, l: "s" },
  ].filter((p, i) => i > 0 || p.v > 0);
  return (
    <div className={className} role="timer" aria-label={`Starts in ${parts.map((p) => `${p.v}${p.l}`).join(" ")}`}>
      <span className="label mr-2">Starts in</span>
      <span className="inline-flex gap-1.5" aria-hidden>
        {parts.map((p) => (
          <span key={p.l} className="inline-flex items-baseline gap-0.5 rounded border border-line bg-bg/70 px-2 py-1">
            <span className="relative inline-flex h-6 overflow-hidden font-mono text-lg tabular text-accent">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={p.v} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.25 }}>
                  {String(p.v).padStart(2, "0")}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="font-mono text-[11px] text-muted">{p.l}</span>
          </span>
        ))}
      </span>
    </div>
  );
}
