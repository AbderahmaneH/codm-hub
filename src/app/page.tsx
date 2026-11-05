"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Crosshair, Dices, MessageSquare, Shield, Swords, Trophy, Users } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { useContent, useSite } from "@/components/SiteProvider";
import { HeroCanvas } from "@/components/HeroCanvas";
import { CountUp } from "@/components/CountUp";
import { KillFeed } from "@/components/Fx";
import { Reveal } from "@/components/Reveal";
import { LinkButton, Skeleton, Chip } from "@/components/ui";
import { LoadoutCard } from "@/components/LoadoutCard";
import { ClipCard } from "@/components/ClipCard";
import { PollCard } from "@/components/PollCard";
import { TOURNAMENT_SELECT, TournamentCard } from "@/components/TournamentCard";
import { useMyVotes } from "@/lib/hooks";
import type { Clan, Clip, Loadout, Poll, Tournament } from "@/lib/types";
import { author, displayName, safeHttpUrl } from "@/lib/utils";

interface HomeData {
  stats: { players: number; loadouts: number; clans: number; codes: number };
  loadouts: Loadout[]; clip: Clip | null; tournament: Tournament | null; poll: Poll | null; clans: Clan[];
  feed: { who: string; verb: string; what: string }[]; meta: string[];
}

const FEATURES = [
  { icon: Crosshair, title: "Gunsmith builds", text: "Real screenshots of members' Gunsmith screens, ranked by upvotes.", href: "/loadouts" },
  { icon: Dices, title: "Loadout generator", text: "Generate a random build with a shareable code, or roll a tested in-game code.", href: "/generator" },
  { icon: MessageSquare, title: "Community posts", text: "Questions, guides and meta arguments. Reply and upvote.", href: "/posts" },
  { icon: Users, title: "Clans & LFG", text: "Find a clan or teammates for ranked tonight.", href: "/clans" },
  { icon: Trophy, title: "Tournaments", text: "Sign up your team for community events.", href: "/tournaments" },
];

export default function Home() {
  const site = useSite();
  const content = useContent();
  const { user } = useAuth();
  const [d, setD] = useState<HomeData | null>(null);
  const lv = useMyVotes("loadout_votes", "loadout_id", user?.id);
  const cv = useMyVotes("clip_votes", "clip_id", user?.id);
  const { scrollY } = useScroll();
  const heroY = useTransform(scrollY, [0, 600], [0, 160]);
  const heroFade = useTransform(scrollY, [0, 500], [1, 0.15]);

  useEffect(() => {
    const sb = supabaseBrowser();
    const week = new Date(Date.now() - 7 * 864e5).toISOString();
    const count = (t: string, f?: (q: any) => any) => {
      let q = sb.from(t).select("*", { count: "exact", head: true });
      if (f) q = f(q);
      return q.then((r: { count: number | null }) => r.count ?? 0);
    };
    Promise.all([
      count("profiles"), count("loadouts"), count("clans"), count("loadout_codes", (q) => q.eq("status", "approved")),
      sb.from("loadouts").select(`*, weapons(name, category), ${author("loadouts")}`).order("vote_count", { ascending: false }).order("created_at", { ascending: false }).limit(3),
      sb.from("clips").select(`*, ${author("clips")}`).gte("created_at", week).order("vote_count", { ascending: false }).limit(1),
      sb.from("tournaments").select(TOURNAMENT_SELECT).eq("status", "open").order("starts_at", { ascending: true, nullsFirst: false }).limit(1),
      sb.from("polls").select("*, poll_votes(*)").eq("active", true).order("created_at", { ascending: false }).limit(1),
      sb.from("clans").select(`*, ${author("clans")}`).eq("recruiting", true).order("created_at", { ascending: false }).limit(3),
      sb.from("loadouts").select(`title, created_at, weapons(name), ${author("loadouts")}`).order("created_at", { ascending: false }).limit(6),
      sb.from("posts").select(`title, created_at, ${author("posts")}`).order("created_at", { ascending: false }).limit(6),
      sb.from("tier_list").select("tier_s, tier_a").eq("id", 1).maybeSingle(),
    ]).then(([players, loadouts, clans, codes, l, c, t, p, cl, rl, rp, tl]) => {
      type Row = { title: string; created_at: string; weapons?: { name: string } | null; profiles?: { username: string; ign: string | null } | null };
      const feed = [
        ...((rl.data as Row[]) ?? []).map((r) => ({ at: r.created_at, who: displayName(r.profiles), verb: "built", what: `${r.weapons?.name ?? ""} ${r.title}`.trim() })),
        ...((rp.data as Row[]) ?? []).map((r) => ({ at: r.created_at, who: displayName(r.profiles), verb: "posted", what: r.title })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
      const tier = tl.data as { tier_s: string[]; tier_a: string[] } | null;
      setD({
        stats: { players, loadouts, clans, codes },
        loadouts: (l.data as Loadout[]) ?? [], clip: (c.data?.[0] as Clip) ?? null,
        tournament: (t.data?.[0] as Tournament) ?? null, poll: (p.data?.[0] as Poll) ?? null, clans: (cl.data as Clan[]) ?? [],
        feed, meta: [...(tier?.tier_s ?? []), ...(tier?.tier_a ?? [])],
      });
    });
  }, []);

  const discord = safeHttpUrl(site.discord_url);
  const words = site.name.split(" ");

  return (
    <>
      {/* HERO */}
      <section className="relative -mt-16 overflow-hidden border-b border-line pt-16">
        <div className="grid-bg absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_70%_50%,black_20%,transparent_70%)]" />
        <motion.div style={{ y: heroY, opacity: heroFade }} className="absolute inset-0"><HeroCanvas className="h-full w-full" /></motion.div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px animate-scan bg-gradient-to-r from-transparent via-accent/60 to-transparent" />
        <div className="wrap relative grid gap-10 py-20 sm:py-28 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div className="flex flex-col gap-6">
            <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="eyebrow flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-heat" />{content.text("home.eyebrow")}
            </motion.span>
            <h1 className="h-display text-[clamp(48px,9vw,104px)]">
              {words.map((w, i) => (
                <motion.span key={i} className="mr-[.22em] inline-block" initial={{ opacity: 0, y: 40, rotateX: -60 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
                  transition={{ delay: 0.1 + i * 0.09, type: "spring", stiffness: 160, damping: 18 }}>
                  {i === words.length - 1 ? <span className="text-accent">{w}</span> : w}
                </motion.span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="max-w-xl text-lg leading-relaxed text-muted">{site.tagline}</motion.p>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="flex flex-wrap gap-3">
              {user ? <LinkButton href="/loadouts" size="lg">Browse loadouts <ArrowRight className="h-4 w-4" /></LinkButton>
                : <LinkButton href="/signup" size="lg">{content.text("home.cta_join")} <ArrowRight className="h-4 w-4" /></LinkButton>}
              <LinkButton href="/generator" variant="outline" size="lg"><Dices className="h-4 w-4" />{content.text("home.cta_roll")}</LinkButton>
              {discord && <a href={discord} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center px-4 font-display font-bold uppercase tracking-[.12em] text-muted hover:text-fg">Discord →</a>}
            </motion.div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.6 }}
            className="bracket grid grid-cols-2 gap-px overflow-hidden border border-line bg-line backdrop-blur">
            {[
              { k: "players", label: "Players", icon: Users },
              { k: "loadouts", label: "Loadouts", icon: Crosshair },
              { k: "clans", label: "Clans", icon: Shield },
              { k: "codes", label: "Loadout codes", icon: Swords },
            ].map(({ k, label, icon: Icon }) => (
              <div key={k} className="flex flex-col gap-2 bg-panel/90 p-5">
                <Icon className="h-5 w-5 text-accent" />
                {d ? <CountUp value={d.stats[k as keyof HomeData["stats"]]} className="font-display text-5xl font-extrabold tabular" /> : <Skeleton className="h-12 w-20" />}
                <span className="label">{label}</span>
              </div>
            ))}
          </motion.div>
          {d && d.feed.length > 0 && <KillFeed items={d.feed} />}
          </div>
        </div>
      </section>

      {/* META TICKER */}
      {d && d.meta.length > 0 && (
        <Link href="/tier-list" className="group block overflow-hidden border-b border-line bg-panel/60 py-3" aria-label="Current meta weapons, open the tier list">
          <div className="flex w-max animate-marquee gap-8 group-hover:[animation-play-state:paused]">
            {[...d.meta, ...d.meta].map((w, i) => (
              <span key={i} className="flex items-center gap-3 font-display text-lg font-bold uppercase tracking-[.12em] text-muted">
                <span className={i % d.meta.length < 4 ? "text-accent" : ""}>{w}</span><span className="text-heat">✕</span>
              </span>
            ))}
          </div>
        </Link>
      )}

      {/* FEATURES */}
      <section className="wrap grid gap-3 py-14 sm:grid-cols-2 lg:grid-cols-5">
        {FEATURES.map((f, i) => ({ ...f, title: content.text(`home.feature${i + 1}.title`), text: content.text(`home.feature${i + 1}.text`) })).map((f, i) => (
          <Reveal key={f.href} delay={i * 0.06}>
            <Link href={f.href} className="group flex h-full flex-col gap-3 rounded-md border border-line bg-panel p-5 transition-colors hover:border-accent/50">
              <f.icon className="h-6 w-6 text-accent transition-transform group-hover:-rotate-12 group-hover:scale-110" />
              <h2 className="font-display text-xl font-bold uppercase tracking-wide">{f.title}</h2>
              <p className="text-sm text-muted">{f.text}</p>
              <span className="mt-auto font-mono text-xs uppercase tracking-[.14em] text-accent opacity-0 transition-opacity group-hover:opacity-100">Open →</span>
            </Link>
          </Reveal>
        ))}
      </section>

      {/* TOP LOADOUTS */}
      <section className="wrap flex flex-col gap-6 py-10">
        <Reveal className="flex items-end justify-between gap-4">
          <div><span className="eyebrow">Most upvoted</span><h2 className="h-display mt-2 text-4xl">{content.text("home.top_title")}</h2></div>
          <Link href="/loadouts" className="font-mono text-xs uppercase tracking-[.14em] text-accent hover:underline">All loadouts →</Link>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {!d ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80" />)
            : d.loadouts.length ? d.loadouts.map((l) => (
              <LoadoutCard key={l.id} l={l} voted={lv.voted.has(l.id)} onVote={(v, n) => { lv.toggle(l.id, v); setD({ ...d, loadouts: d.loadouts.map((x) => x.id === l.id ? { ...x, vote_count: n } : x) }); }} />
            )) : <p className="col-span-full rounded-md border border-dashed border-line p-8 text-center text-muted">No loadouts yet. <Link href="/loadouts" className="text-accent hover:underline">Share the first build</Link>.</p>}
        </div>
      </section>

      {/* ROW: clip / tournament / poll */}
      <section className="wrap grid gap-6 py-10 lg:grid-cols-3">
        <Reveal className="flex flex-col gap-4">
          <div className="flex items-end justify-between"><h2 className="h-display text-2xl">Clip of the week</h2><Link href="/clips" className="font-mono text-xs uppercase tracking-[.14em] text-accent">All →</Link></div>
          {!d ? <Skeleton className="h-72" /> : d.clip
            ? <ClipCard c={d.clip} star voted={cv.voted.has(d.clip.id)} onVote={(v, n) => { cv.toggle(d.clip!.id, v); setD({ ...d, clip: { ...d.clip!, vote_count: n } }); }} />
            : <p className="rounded-md border border-dashed border-line p-8 text-center text-sm text-muted">No clips this week. Upload one to take the spot.</p>}
        </Reveal>
        <Reveal delay={0.06} className="flex flex-col gap-4">
          <div className="flex items-end justify-between"><h2 className="h-display text-2xl">Next tournament</h2><Link href="/tournaments" className="font-mono text-xs uppercase tracking-[.14em] text-accent">All →</Link></div>
          {!d ? <Skeleton className="h-72" /> : d.tournament ? <TournamentCard t={d.tournament} compact />
            : <p className="rounded-md border border-dashed border-line p-8 text-center text-sm text-muted">No tournament open right now.</p>}
        </Reveal>
        <Reveal delay={0.12} className="flex flex-col gap-4">
          <div className="flex items-end justify-between"><h2 className="h-display text-2xl">Community poll</h2><Link href="/polls" className="font-mono text-xs uppercase tracking-[.14em] text-accent">All →</Link></div>
          {!d ? <Skeleton className="h-72" /> : d.poll ? <PollCard poll={d.poll} />
            : <p className="rounded-md border border-dashed border-line p-8 text-center text-sm text-muted">No poll running.</p>}
        </Reveal>
      </section>

      {/* CLANS */}
      {d && d.clans.length > 0 && (
        <section className="wrap flex flex-col gap-6 py-10">
          <Reveal className="flex items-end justify-between gap-4">
            <div><span className="eyebrow">Recruiting now</span><h2 className="h-display mt-2 text-4xl">Clans looking for players</h2></div>
            <Link href="/clans" className="font-mono text-xs uppercase tracking-[.14em] text-accent hover:underline">All clans →</Link>
          </Reveal>
          <div className="grid gap-3 md:grid-cols-3">
            {d.clans.map((c, i) => (
              <Reveal key={c.id} delay={i * 0.05}>
                <Link href="/clans" className="flex h-full flex-col gap-2 rounded-md border border-line bg-panel p-5 hover:border-accent/50">
                  <span className="font-display text-xl font-bold uppercase">{c.tag && <span className="text-accent">[{c.tag}] </span>}{c.name}</span>
                  <div className="flex flex-wrap gap-1.5"><Chip>{c.region}</Chip><Chip>{c.min_rank}+</Chip><Chip>{c.focus}</Chip></div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
