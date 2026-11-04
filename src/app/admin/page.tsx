"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Crosshair, Film, KeyRound, Shield, Trophy, Users, Zap } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { CountUp } from "@/components/CountUp";
import { Skeleton } from "@/components/ui";
import { timeAgo } from "@/lib/utils";

interface Stats {
  users: number; loadouts: number; clips: number; clans: number; lfg: number; pending: number; reported: number; openTournaments: number;
  series: { day: string; Signups: number; Loadouts: number; Clips: number; Codes: number }[];
  byCategory: { name: string; value: number }[];
  topWeapons: { name: string; value: number }[];
  recent: { kind: string; text: string; at: string }[];
}

const DAYS = 14;
const AXIS = { stroke: "rgb(146 155 131)", fontSize: 11, fontFamily: "var(--font-mono)" };

export default function AdminOverview() {
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => {
    const sb = supabaseBrowser();
    const since = new Date(Date.now() - DAYS * 864e5).toISOString();
    const now = new Date().toISOString();
    const count = async (t: string, f?: (q: any) => any) => {
      let q = sb.from(t).select("*", { count: "exact", head: true });
      if (f) q = f(q);
      const { count } = await q;
      return count ?? 0;
    };
    (async () => {
      const [users, loadouts, clips, clans, lfg, pending, reported, openTournaments, p, l, c, k, lw, recentL, recentC, recentU] = await Promise.all([
        count("profiles"), count("loadouts"), count("clips"), count("clans"),
        count("lfg_posts", (q) => q.gt("expires_at", now)),
        count("loadout_codes", (q) => q.eq("status", "pending")),
        count("loadout_codes", (q) => q.gt("report_count", 0)),
        count("tournaments", (q) => q.eq("status", "open")),
        sb.from("profiles").select("created_at").gte("created_at", since),
        sb.from("loadouts").select("created_at").gte("created_at", since),
        sb.from("clips").select("created_at").gte("created_at", since),
        sb.from("loadout_codes").select("created_at").gte("created_at", since),
        sb.from("loadouts").select("weapons(name, category)").limit(5000),
        sb.from("loadouts").select("title, created_at, profiles!loadouts_user_id_fkey(username)").order("created_at", { ascending: false }).limit(5),
        sb.from("loadout_codes").select("code, status, created_at, profiles!loadout_codes_user_id_fkey(username)").order("created_at", { ascending: false }).limit(5),
        sb.from("profiles").select("username, created_at").order("created_at", { ascending: false }).limit(5),
      ]);

      const keys: string[] = [];
      for (let i = DAYS - 1; i >= 0; i--) keys.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
      const bucket = (rows: { created_at: string }[] | null) => {
        const m: Record<string, number> = {};
        (rows ?? []).forEach((r) => { const d = r.created_at.slice(0, 10); m[d] = (m[d] ?? 0) + 1; });
        return m;
      };
      const [bp, bl, bc, bk] = [bucket(p.data), bucket(l.data), bucket(c.data), bucket(k.data)];
      const series = keys.map((d) => ({ day: d.slice(5), Signups: bp[d] ?? 0, Loadouts: bl[d] ?? 0, Clips: bc[d] ?? 0, Codes: bk[d] ?? 0 }));

      const cat: Record<string, number> = {}; const wpn: Record<string, number> = {};
      ((lw.data ?? []) as unknown as { weapons: { name: string; category: string } | null }[]).forEach((r) => {
        if (!r.weapons) return;
        cat[r.weapons.category] = (cat[r.weapons.category] ?? 0) + 1;
        wpn[r.weapons.name] = (wpn[r.weapons.name] ?? 0) + 1;
      });
      const toArr = (o: Record<string, number>) => Object.entries(o).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

      type Named = { username: string } | null;
      const recent = [
        ...((recentU.data ?? []) as { username: string; created_at: string }[]).map((r) => ({ kind: "user", text: `@${r.username} joined`, at: r.created_at })),
        ...((recentL.data ?? []) as unknown as { title: string; created_at: string; profiles: Named }[]).map((r) => ({ kind: "loadout", text: `@${r.profiles?.username ?? "?"} posted “${r.title}”`, at: r.created_at })),
        ...((recentC.data ?? []) as unknown as { code: string; status: string; created_at: string; profiles: Named }[]).map((r) => ({ kind: "code", text: `@${r.profiles?.username ?? "?"} submitted ${r.code} (${r.status})`, at: r.created_at })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

      setS({ users, loadouts, clips, clans, lfg, pending, reported, openTournaments, series, byCategory: toArr(cat), topWeapons: toArr(wpn).slice(0, 8), recent });
    })();
  }, []);

  const tiles = s ? [
    { label: "Players", value: s.users, icon: Users, href: "/admin/users" },
    { label: "Loadouts", value: s.loadouts, icon: Crosshair, href: "/admin/content" },
    { label: "Clips", value: s.clips, icon: Film, href: "/admin/content" },
    { label: "Clans", value: s.clans, icon: Shield, href: "/admin/content" },
    { label: "Live LFG posts", value: s.lfg, icon: Zap, href: "/admin/content" },
    { label: "Open tournaments", value: s.openTournaments, icon: Trophy, href: "/admin/tournaments" },
  ] : [];

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Overview">What&apos;s happening in the community over the last {DAYS} days.</AdminHeader>

      {s && (s.pending > 0 || s.reported > 0) && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-3 rounded-md border border-accent/40 bg-accent/10 px-4 py-3">
          <AlertTriangle className="h-5 w-5 text-accent" />
          <p className="text-sm"><b>{s.pending}</b> code{s.pending === 1 ? "" : "s"} waiting for review{s.reported > 0 && <> · <b>{s.reported}</b> reported</>}.</p>
          <Link href="/admin/codes" className="ml-auto font-display text-sm font-bold uppercase tracking-[.12em] text-accent hover:underline">Review now →</Link>
        </motion.div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {!s ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />) : tiles.map((t, i) => (
          <motion.div key={t.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
            <Link href={t.href} className="flex h-full flex-col gap-2 rounded-md border border-line bg-panel p-4 transition-colors hover:border-accent/40">
              <t.icon className="h-4 w-4 text-accent" />
              <CountUp value={t.value} className="font-display text-4xl font-extrabold tabular" />
              <span className="label">{t.label}</span>
            </Link>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <section className="panel p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold uppercase tracking-wide">Activity</h2>
            <div className="flex flex-wrap gap-3 font-mono text-[11px] text-muted">
              {[["Signups", "#6cc0ff"], ["Loadouts", "#ffb21c"], ["Clips", "#ff6a3d"], ["Codes", "#7fd36b"]].map(([n, c]) => <span key={n} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{n}</span>)}
            </div>
          </div>
          <div className="h-72">
            {!s ? <Skeleton className="h-full" /> : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={s.series} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <defs>
                    {[["Signups", "#6cc0ff"], ["Loadouts", "#ffb21c"], ["Clips", "#ff6a3d"], ["Codes", "#7fd36b"]].map(([n, c]) => (
                      <linearGradient key={n} id={`g-${n}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity={0.35} /><stop offset="100%" stopColor={c} stopOpacity={0} /></linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid stroke="rgb(44 52 37)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" tick={AXIS} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: "rgb(19 23 16)", border: "1px solid rgb(44 52 37)", borderRadius: 6, fontSize: 12 }} labelStyle={{ color: "rgb(233 236 221)" }} />
                  {[["Signups", "#6cc0ff"], ["Loadouts", "#ffb21c"], ["Clips", "#ff6a3d"], ["Codes", "#7fd36b"]].map(([n, c]) => (
                    <Area key={n} type="monotone" dataKey={n} stroke={c} strokeWidth={2} fill={`url(#g-${n})`} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-wide">Recent activity</h2>
          {!s ? <Skeleton className="h-60" /> : s.recent.length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
            <ul className="flex flex-col gap-3">
              {s.recent.map((r, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${r.kind === "user" ? "bg-info" : r.kind === "code" ? "bg-good" : "bg-accent"}`} />
                  <div className="min-w-0"><p className="[overflow-wrap:anywhere]">{r.text}</p><p className="font-mono text-[11px] text-muted">{timeAgo(r.at)}</p></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-wide">Loadouts by weapon class</h2>
          <div className="h-64">
            {!s ? <Skeleton className="h-full" /> : s.byCategory.length === 0 ? <p className="text-sm text-muted">No loadouts yet.</p> : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.byCategory} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgb(44 52 37)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} interval={0} />
                  <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: "rgba(255,178,28,.06)" }} contentStyle={{ background: "rgb(19 23 16)", border: "1px solid rgb(44 52 37)", borderRadius: 6, fontSize: 12 }} />
                  <Bar dataKey="value" name="Loadouts" fill="#ffb21c" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
        <section className="panel p-5">
          <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-wide">Most shared weapons</h2>
          {!s ? <Skeleton className="h-64" /> : s.topWeapons.length === 0 ? <p className="text-sm text-muted">No loadouts yet.</p> : (
            <ul className="flex flex-col gap-2.5">
              {s.topWeapons.map((w, i) => (
                <li key={w.name} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-sm">
                  <span className="truncate font-semibold">{w.name}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-panel2"><motion.span className="block h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${(w.value / s.topWeapons[0].value) * 100}%` }} transition={{ delay: i * 0.05, duration: 0.6 }} /></span>
                  <span className="text-right font-mono tabular text-muted">{w.value}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { href: "/admin/codes", icon: KeyRound, t: "Review codes", d: "Approve codes after testing them in-game." },
          { href: "/admin/tournaments", icon: Trophy, t: "Run a tournament", d: "Create an event and manage sign-ups." },
          { href: "/admin/tier-list", icon: Crosshair, t: "Update tier list", d: "Re-rank weapons after a patch." },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="group flex gap-3 rounded-md border border-line bg-panel p-4 hover:border-accent/40">
            <q.icon className="h-5 w-5 shrink-0 text-accent transition-transform group-hover:scale-110" />
            <div><p className="font-display font-bold uppercase tracking-wide">{q.t}</p><p className="text-sm text-muted">{q.d}</p></div>
          </Link>
        ))}
      </div>
    </div>
  );
}
