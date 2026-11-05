"use client";

import { useLists } from "@/lib/hooks";
import { useCallback, useEffect, useState } from "react";
import { Clock, Copy } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, PageHeader, Select, SkeletonGrid } from "@/components/ui";
import { LoginPrompt } from "@/components/LoginPrompt";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { Byline } from "@/components/Author";
import { LFG_MODES, RANKS, REGIONS } from "@/lib/constants";
import type { LfgPost } from "@/lib/types";
import { author, friendlyError } from "@/lib/utils";

function left(iso: string) {
  const m = Math.max(0, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h left` : `${m}m left`;
}

export default function LfgPage() {
  const L = useLists();
  const { user, profile, isStaff } = useAuth();
  const [items, setItems] = useState<LfgPost[] | null>(null);
  const [mode, setMode] = useState("");
  const [region, setRegion] = useState("");
  const [f, setF] = useState({ mode: LFG_MODES[0], rank: RANKS[0], need: "1", region: REGIONS[0], play_time: "", contact: "", note: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (profile) setF((x) => ({ ...x, rank: profile.rank || x.rank, region: profile.region || x.region, contact: x.contact || profile.ign || "" })); }, [profile]);

  const load = useCallback(async () => {
    let q = supabaseBrowser().from("lfg_posts").select(`*, ${author("lfg_posts")}`).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    if (mode) q = q.eq("mode", mode);
    if (region) q = q.eq("region", region);
    const { data, error } = await q.limit(100);
    if (error) toast.error(friendlyError(error));
    setItems((data as LfgPost[]) ?? []);
  }, [mode, region]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("lfg_posts").insert({ ...f, need: Number(f.need), play_time: f.play_time.trim() || null, contact: f.contact.trim(), note: f.note.trim() || null, user_id: user.id });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success("Posted. Good luck out there.");
    setF({ ...f, play_time: "", note: "" });
    load();
  }
  async function remove(p: LfgPost) {
    const { error } = await supabaseBrowser().from("lfg_posts").delete().eq("id", p.id);
    if (error) toast.error(friendlyError(error)); else load();
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="lfg" eyebrow="Looking for group" title="Find teammates">Posts disappear after 24 hours. Say what you need, when you play and how to reach you.</PageHeader>
      {!user ? <LoginPrompt action="post an LFG" /> : !profile?.banned && (
        <form onSubmit={post} className="panel bracket grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Mode"><Select options={L.lfgModes} value={f.mode} onChange={set("mode")} /></Field>
          <Field label="My rank"><Select options={L.ranks} value={f.rank} onChange={set("rank")} /></Field>
          <Field label="Players needed"><Select options={["1", "2", "3", "4"]} value={f.need} onChange={set("need")} /></Field>
          <Field label="Region"><Select options={L.regions} value={f.region} onChange={set("region")} /></Field>
          <Field label="When"><Input maxLength={60} placeholder="Now · tonight 21:00" value={f.play_time} onChange={set("play_time")} /></Field>
          <Field label="Contact"><Input required minLength={2} maxLength={80} placeholder="IGN or Discord" value={f.contact} onChange={set("contact")} /></Field>
          <Field label="Note" className="sm:col-span-2"><Input maxLength={160} placeholder="Mic required, chill vibes, need a sniper" value={f.note} onChange={set("note")} /></Field>
          <div className="flex items-end sm:col-span-2 lg:col-span-4"><Button type="submit" loading={busy}>Post LFG</Button><span className="ml-3 text-xs text-muted">Up to 3 active posts per player.</span></div>
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        <Select aria-label="Mode" className="w-auto" value={mode} onChange={(e) => setMode(e.target.value)} options={L.lfgModes} placeholder="All modes" />
        <Select aria-label="Region" className="w-auto" value={region} onChange={(e) => setRegion(e.target.value)} options={L.regions} placeholder="All regions" />
      </div>
      {items === null ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-56" /></div>
        : items.length === 0 ? <EmptyState title="No one's looking right now">Post an LFG and be the first.</EmptyState>
        : (
          <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <StaggerItem key={p.id}>
                <article className="panel flex h-full flex-col gap-3 p-5 transition-colors hover:border-accent/40">
                  <div className="flex flex-wrap items-center gap-1.5"><Chip tone="heat">{p.mode}</Chip><Chip>{p.rank}</Chip><Chip>{p.region}</Chip>
                    <span className="ml-auto flex items-center gap-1 font-mono text-[11px] text-muted"><Clock className="h-3 w-3" />{left(p.expires_at)}</span></div>
                  <h3 className="font-display text-2xl font-extrabold uppercase">Need {p.need} player{p.need > 1 ? "s" : ""}{p.play_time && <span className="text-muted"> · {p.play_time}</span>}</h3>
                  {p.note && <p className="text-sm [overflow-wrap:anywhere]">{p.note}</p>}
                  <p className="flex min-w-0 items-center gap-2 text-sm"><span className="label">Contact</span><span className="select-all truncate font-semibold">{p.contact}</span>
                    <button onClick={() => { navigator.clipboard?.writeText(p.contact).then(() => toast.success("Contact copied.")).catch(() => {}); }} className="text-muted hover:text-accent" aria-label="Copy contact"><Copy className="h-3.5 w-3.5" /></button></p>
                  <div className="mt-auto flex items-center gap-2 border-t border-dashed border-line pt-3">
                    <Byline p={p.profiles} at={p.created_at} />
                    <span className="ml-auto">{(user?.id === p.user_id || isStaff) && <ConfirmButton onConfirm={() => remove(p)} />}</span>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </Stagger>
        )}
    </div>
  );
}
