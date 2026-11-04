"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeftRight, CheckCircle2, Crosshair, HeartPulse, Maximize2, Package, Plus, Radiation, Search, Shield, Skull, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid, Textarea } from "@/components/ui";
import { LoginPrompt } from "@/components/LoginPrompt";
import { FileDrop } from "@/components/FileDrop";
import { Byline } from "@/components/Author";
import { Reveal, Stagger, StaggerItem } from "@/components/Reveal";
import { MAX_SCREENSHOT_RAW_MB } from "@/lib/constants";
import type { DmzPost } from "@/lib/types";
import { author, cn, friendlyError, publicUrl, removeMedia, uploadMedia } from "@/lib/utils";

const KINDS = ["Trade", "Show off", "Squad up"] as const;
const PAGE = 24;

export default function DmzPage() {
  const [tab, setTab] = useState<"board" | "guide">("board");
  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader eyebrow="Extraction mode" title="DMZ: Recon">
        Squad up in threes, loot, finish contracts and get out before the radiation closes in. Post your best extractions, trade with other operators, or read the field guide.
      </PageHeader>
      <div className="flex gap-1 self-start rounded-md border border-line bg-panel p-1" role="tablist">
        {([["board", "Exchange board"], ["guide", "Field guide"]] as const).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
            className={cn("relative rounded px-4 py-2 font-display text-sm font-bold uppercase tracking-[.1em]", tab === v ? "text-accent" : "text-muted hover:text-fg")}>
            {tab === v && <motion.span layoutId="dmz-tab" className="absolute inset-0 rounded bg-accent/10" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>
      {tab === "board" ? <Board /> : <Guide />}
    </div>
  );
}

/* ------------------------------ Board ------------------------------ */

function Board() {
  const { user, profile, isStaff } = useAuth();
  const [items, setItems] = useState<DmzPost[] | null>(null);
  const [more, setMore] = useState(false);
  const [f, setF] = useState({ kind: "", q: "", open: "1" });
  const [posting, setPosting] = useState(false);

  const load = useCallback(async (offset = 0) => {
    let q = supabaseBrowser().from("dmz_posts").select(`*, ${author("dmz_posts")}`);
    if (f.kind) q = q.eq("kind", f.kind);
    if (f.open) q = q.eq("resolved", false);
    const term = f.q.trim().replace(/[%_,()]/g, "");
    if (term) q = q.or(`title.ilike.%${term}%,offering.ilike.%${term}%,wanted.ilike.%${term}%`);
    const { data, error } = await q.order("created_at", { ascending: false }).range(offset, offset + PAGE - 1);
    if (error) { toast.error(friendlyError(error)); setItems((p) => p ?? []); return; }
    const rows = (data as DmzPost[]) ?? [];
    setItems((prev) => (offset === 0 ? rows : [...(prev ?? []), ...rows]));
    setMore(rows.length === PAGE);
  }, [f]);

  useEffect(() => { setItems(null); const t = setTimeout(() => load(0), f.q ? 300 : 0); return () => clearTimeout(t); }, [load, f.q]);

  async function remove(p: DmzPost) {
    const { error } = await supabaseBrowser().from("dmz_posts").delete().eq("id", p.id);
    if (error) { toast.error(friendlyError(error)); return; }
    await removeMedia("screenshots", p.screenshot_path);
    setItems((x) => (x ?? []).filter((r) => r.id !== p.id));
    toast.success("Post deleted.");
  }

  async function resolve(p: DmzPost) {
    const { error } = await supabaseBrowser().from("dmz_posts").update({ resolved: !p.resolved }).eq("id", p.id);
    if (error) return toast.error(friendlyError(error));
    setItems((x) => (x ?? []).map((r) => (r.id === p.id ? { ...r, resolved: !p.resolved } : r)).filter((r) => !f.open || !r.resolved));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input placeholder="Search guns, items, posts" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className="pl-9" aria-label="Search posts" />
        </div>
        <Select aria-label="Status" value={f.open} onChange={(e) => setF({ ...f, open: e.target.value })} options={[{ value: "1", label: "Open only" }, { value: "", label: "Include done" }]} className="w-auto" />
        {user && !profile?.banned && <Button onClick={() => setPosting(true)}><Plus className="h-4 w-4" />New post</Button>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["", ...KINDS].map((k) => (
          <button key={k || "all"} onClick={() => setF({ ...f, kind: k })}
            className={`chip cursor-pointer transition-colors ${f.kind === k ? "border-accent bg-accent/10 text-accent" : "hover:text-fg"}`}>{k || "Everything"}</button>
        ))}
      </div>
      {!user && <LoginPrompt action="post DMZ screenshots and trade with other operators" />}

      <div className="rounded-md border border-heat/30 bg-heat/5 px-4 py-3 text-sm text-muted">
        <span className="font-semibold text-fg">Stay safe:</span> never share your account login, and never pay real money to strangers. Trades between players happen in-game and at your own risk. Report scams to staff.
      </div>

      {items === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-96" /></div>
      ) : items.length === 0 ? (
        <EmptyState title="No posts yet" action={user ? <Button onClick={() => setPosting(true)}>Post the first one</Button> : undefined}>
          Drop a screenshot of a gun you extracted, something you want to swap, or your squad looking for a third.
        </EmptyState>
      ) : (
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => {
            const mine = user?.id === p.user_id;
            return (
              <StaggerItem key={p.id} className="flex">
                <DmzCard p={p} actions={<>
                  {mine && <Button size="sm" variant="ghost" onClick={() => resolve(p)}>{p.resolved ? "Reopen" : "Mark done"}</Button>}
                  {(mine || isStaff) && <ConfirmButton onConfirm={() => remove(p)} />}
                </>} />
              </StaggerItem>
            );
          })}
        </Stagger>
      )}
      {more && <div className="flex justify-center"><Button variant="outline" onClick={() => load(items?.length ?? 0)}>Load more</Button></div>}
      <NewPost open={posting} onClose={() => setPosting(false)} onDone={() => { setPosting(false); load(0); }} />
    </div>
  );
}

function DmzCard({ p, actions }: { p: DmzPost; actions: React.ReactNode }) {
  const [zoom, setZoom] = useState(false);
  const src = publicUrl("screenshots", p.screenshot_path);
  const tone = p.kind === "Trade" ? "accent" : p.kind === "Squad up" ? "info" : "heat";
  return (
    <article className={cn("group flex w-full flex-col overflow-hidden rounded-md border border-line bg-panel transition-colors hover:border-accent/40", p.resolved && "opacity-60")}>
      <button type="button" onClick={() => setZoom(true)} className="relative block aspect-video w-full overflow-hidden bg-bg" aria-label={`View ${p.title} screenshot full size`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`DMZ screenshot: ${p.title}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        <span className="absolute right-2 top-2 rounded bg-bg/70 p-1.5 opacity-0 transition-opacity group-hover:opacity-100"><Maximize2 className="h-4 w-4" /></span>
        <span className="absolute left-2 top-2"><Chip tone={tone}>{p.kind}</Chip></span>
        {p.resolved && <span className="absolute bottom-2 left-2"><Chip tone="good"><CheckCircle2 className="h-3 w-3" />Done</Chip></span>}
      </button>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide [overflow-wrap:anywhere]">{p.title}</h3>
        {(p.offering || p.wanted) && (
          <dl className="grid gap-1.5 text-sm">
            {p.offering && <div className="flex gap-2"><dt className="label w-14 shrink-0 pt-0.5">Has</dt><dd className="[overflow-wrap:anywhere]">{p.offering}</dd></div>}
            {p.wanted && <div className="flex gap-2"><dt className="label w-14 shrink-0 pt-0.5">Wants</dt><dd className="[overflow-wrap:anywhere]">{p.wanted}</dd></div>}
          </dl>
        )}
        {p.details && <p className="line-clamp-3 text-sm text-muted [overflow-wrap:anywhere]">{p.details}</p>}
        {p.contact && <p className="font-mono text-xs text-accent [overflow-wrap:anywhere]">{p.contact}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3">
          <Byline p={p.profiles} at={p.created_at} />
          <span className="ml-auto flex items-center gap-1">{actions}</span>
        </div>
      </div>
      <Modal open={zoom} onClose={() => setZoom(false)} title={p.title} wide>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Full screenshot for ${p.title}`} className="w-full rounded border border-line" />
        {p.details && <p className="mt-4 whitespace-pre-wrap text-sm text-muted [overflow-wrap:anywhere]">{p.details}</p>}
      </Modal>
    </article>
  );
}

function NewPost({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { user, profile } = useAuth();
  const empty = { kind: "Trade" as string, title: "", offering: "", wanted: "", details: "", contact: "" };
  const [f, setF] = useState(empty);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open && !f.contact && profile?.ign) setF((x) => ({ ...x, contact: `IGN: ${profile.ign}${profile.codm_uid ? ` · UID ${profile.codm_uid}` : ""}` })); }, [open, profile, f.contact]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!file) return setError("Add a screenshot.");
    setBusy(true); setError("");
    let path = "";
    try {
      path = await uploadMedia("screenshots", user.id, file);
      const t = (v: string) => v.trim() || null;
      const { error } = await supabaseBrowser().from("dmz_posts").insert({
        kind: f.kind, title: f.title.trim(), offering: t(f.offering), wanted: t(f.wanted), details: t(f.details), contact: t(f.contact), screenshot_path: path, user_id: user.id,
      });
      if (error) throw error;
      toast.success("Posted to the DMZ board.");
      setF(empty); setFile(null);
      onDone();
    } catch (err) {
      if (path) await removeMedia("screenshots", path);
      setError(friendlyError(err));
    } finally { setBusy(false); }
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <Modal open={open} onClose={onClose} title="New DMZ post">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FileDrop kind="image" file={file} maxMb={MAX_SCREENSHOT_RAW_MB} prompt="Drop your DMZ screenshot" onFile={(fl, err) => { setFile(fl); setError(err ?? ""); }} />
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field label="Type"><Select options={[...KINDS]} value={f.kind} onChange={set("kind")} /></Field>
          <Field label="Title"><Input required minLength={2} maxLength={60} placeholder={f.kind === "Squad up" ? "e.g. Need 1 for Hard mode runs" : "e.g. Gold-tier M13 from Kirana Base"} value={f.title} onChange={set("title")} /></Field>
        </div>
        {f.kind === "Trade" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="I have"><Input maxLength={120} placeholder="Gun, attachments, keys…" value={f.offering} onChange={set("offering")} /></Field>
            <Field label="I want"><Input maxLength={120} placeholder="What you'd swap for" value={f.wanted} onChange={set("wanted")} /></Field>
          </div>
        )}
        <Field label="Details (optional)"><Textarea maxLength={600} placeholder="Difficulty, region, when you play, how the trade works" value={f.details} onChange={set("details")} /></Field>
        <Field label="How to reach you" hint="IGN, UID or Discord. Never your password."><Input maxLength={80} value={f.contact} onChange={set("contact")} /></Field>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Post</Button></div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Guide ------------------------------ */

const FACTS = [
  ["Launched", "Season 11 · Dec 2025"],
  ["Squad", "3 players"],
  ["Type", "PvPvE extraction"],
  ["Maps", "Serpent Island, Rebirth Island"],
];

const TALENTS = [
  { icon: Package, name: "Scavenger", text: "Faster, quieter movement and quicker looting. The best pick while you learn the map." },
  { icon: Wrench, name: "Assembler", text: "Faster swaps and reloads, less recoil and flinch. Built for aggressive squads." },
  { icon: HeartPulse, name: "Medical", text: "Faster heals and revives, passive regen and more HP while downed. Keeps the squad alive in long fights." },
];

const CONTRACTS = [
  ["Bounty", "Hunt a high-value target. Its rough location is marked, and it's usually guarded. Often pays 100k+."],
  ["Intelligence", "Recover hard drives or intel from a target area, sometimes by taking out an MVT."],
  ["Raid Weapon Stash", "Break into a weapon cache for cash and extra gear."],
  ["Destroy Supplies", "Plant explosives at the marked supply points."],
];

const POIS = ["Serpent's Fortress", "Port", "Beach", "Serpent Town", "Residential", "Observatory", "Central Business District", "Kirana Ship", "Kirana Base", "Refinery"];

const TIPS = [
  "Start on Normal. You keep your equipped gear on death and only lose your backpack.",
  "Put your best item in the safe box. It survives a wipe.",
  "Loot is only yours once you extract. A short run that gets out beats a full 25 minutes that doesn't.",
  "Always carry armor plates. Save grenades for elites and bosses.",
  "Open lockers one at a time and move slowly in buildings. Ninjas and shield units ambush squads.",
  "Watch the radiation zone. It grows and shuts extraction points as it spreads.",
  "Contracts and missions still give XP even if you don't extract.",
];

function Guide() {
  return (
    <div className="flex flex-col gap-12">
      <Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map(([k, v]) => (
            <div key={k} className="rounded-md border border-line bg-panel p-4">
              <p className="label">{k}</p><p className="mt-1 font-display text-xl font-bold uppercase">{v}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <GuideSection icon={Crosshair} title="How a run works">
        <ol className="grid gap-3 md:grid-cols-4">
          {[
            ["Deploy", "Drop in with your squad and your chosen talent, carrying the gear you're willing to lose."],
            ["Loot & contracts", "Grab weapons, attachments, plates, backpacks and valuables. Take contracts for cash."],
            ["Survive", "Two AI factions, Kurohana Corp and Atlas Corp, shoot on sight, and enemy squads hunt the same loot."],
            ["Extract", "Reach a helicopter exfil before the radiation takes it. Only extracted loot is kept."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3 rounded-md border border-line bg-panel p-4">
              <span className="font-display text-3xl font-extrabold text-accent/40">{i + 1}</span>
              <div><p className="font-display font-bold uppercase tracking-wide">{t}</p><p className="text-sm text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
      </GuideSection>

      <GuideSection icon={Shield} title="Difficulty">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-good/30 bg-panel p-5">
            <Chip tone="good">Normal</Chip>
            <p className="mt-3 text-sm text-muted">Low-tier gear only. If you die you lose your backpack items but keep your equipped gear. Start here.</p>
          </div>
          <div className="rounded-md border border-bad/30 bg-panel p-5">
            <Chip tone="bad">Hard</Chip>
            <p className="mt-3 text-sm text-muted">High-tier loot is available and the stakes are higher. If you die you lose everything except your weapons.</p>
          </div>
        </div>
      </GuideSection>

      <GuideSection icon={Users} title="Talents">
        <div className="grid gap-3 md:grid-cols-3">
          {TALENTS.map((t) => (
            <div key={t.name} className="rounded-md border border-line bg-panel p-5">
              <t.icon className="h-6 w-6 text-accent" />
              <p className="mt-3 font-display text-lg font-bold uppercase tracking-wide">{t.name}</p>
              <p className="text-sm text-muted">{t.text}</p>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection icon={ArrowLeftRight} title="Contracts">
        <div className="grid gap-2 md:grid-cols-2">
          {CONTRACTS.map(([n, d]) => (
            <div key={n} className="rounded-md border border-line bg-panel p-4">
              <p className="font-display font-bold uppercase tracking-wide text-accent">{n}</p><p className="text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection icon={Radiation} title="Extraction">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-line bg-panel p-5 text-sm text-muted">
            <p className="font-display text-lg font-bold uppercase text-fg">Serpent Island</p>
            <p className="mt-2">Helicopter exfils are spread across the map. A radiation zone moves and grows, closing exfils as it covers them. When every normal exfil is gone, one final helicopter appears.</p>
          </div>
          <div className="rounded-md border border-line bg-panel p-5 text-sm text-muted">
            <p className="font-display text-lg font-bold uppercase text-fg">Rebirth Island <Chip tone="heat" className="ml-1">Season 4 · 2026</Chip></p>
            <p className="mt-2">Dual-switch extraction: activate two computer terminals to start it. The first extraction triggers a boss fight. Later ones are standard helicopter pickups with a cooldown between them.</p>
          </div>
        </div>
      </GuideSection>

      <GuideSection icon={Skull} title="Threats">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-md border border-line bg-panel p-5"><p className="font-display font-bold uppercase">Soldiers & elites</p><p className="text-sm text-muted">Regular troops, armored elites, shield carriers and ambushing ninjas.</p></div>
          <div className="rounded-md border border-line bg-panel p-5"><p className="font-display font-bold uppercase">Rook</p><p className="text-sm text-muted">Follows you across the map. Unload on him when he&apos;s staggered.</p></div>
          <div className="rounded-md border border-line bg-panel p-5"><p className="font-display font-bold uppercase">Drone</p><p className="text-sm text-muted">Slow and heavily armored with a big health pool. Peek, shoot, take cover.</p></div>
        </div>
      </GuideSection>

      <GuideSection icon={Package} title="Serpent Island points of interest">
        <div className="flex flex-wrap gap-2">{POIS.map((p) => <Chip key={p}>{p}</Chip>)}</div>
      </GuideSection>

      <GuideSection icon={CheckCircle2} title="Field tips">
        <ul className="grid gap-2 md:grid-cols-2">
          {TIPS.map((t) => <li key={t} className="flex gap-3 rounded-md border border-line bg-panel p-4 text-sm"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{t}</li>)}
        </ul>
      </GuideSection>

      <p className="text-xs text-muted">DMZ: Recon changes every season. This guide reflects public info up to Season 4 (2026); check in-game for the latest.</p>
    </div>
  );
}

function GuideSection({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <section className="flex flex-col gap-4">
        <h2 className="h-display flex items-center gap-3 text-2xl"><Icon className="h-6 w-6 text-accent" />{title}</h2>
        {children}
      </section>
    </Reveal>
  );
}
