"use client";

import { useLists } from "@/lib/hooks";
import { useCallback, useEffect, useState } from "react";
import { Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid, Textarea } from "@/components/ui";
import { LoginPrompt } from "@/components/LoginPrompt";
import { TiltCard } from "@/components/TiltCard";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { Byline } from "@/components/Author";
import { CLAN_FOCUS, RANKS, REGIONS } from "@/lib/constants";
import type { Clan } from "@/lib/types";
import { author, friendlyError } from "@/lib/utils";

const EMPTY = { name: "", tag: "", region: REGIONS[0], min_rank: RANKS[0], focus: CLAN_FOCUS[0], languages: "", contact: "", about: "", recruiting: true };

export default function ClansPage() {
  const L = useLists();
  const { user, profile, isStaff } = useAuth();
  const [items, setItems] = useState<Clan[] | null>(null);
  const [region, setRegion] = useState("");
  const [recruiting, setRecruiting] = useState(false);
  const [edit, setEdit] = useState<Clan | "new" | null>(null);

  const load = useCallback(async () => {
    let q = supabaseBrowser().from("clans").select(`*, ${author("clans")}`).order("recruiting", { ascending: false }).order("created_at", { ascending: false });
    if (region) q = q.eq("region", region);
    if (recruiting) q = q.eq("recruiting", true);
    const { data, error } = await q.limit(200);
    if (error) toast.error(friendlyError(error));
    setItems((data as Clan[]) ?? []);
  }, [region, recruiting]);
  useEffect(() => { load(); }, [load]);

  async function toggle(c: Clan) {
    const { error } = await supabaseBrowser().from("clans").update({ recruiting: !c.recruiting }).eq("id", c.id);
    if (error) toast.error(friendlyError(error)); else load();
  }
  async function remove(c: Clan) {
    const { error } = await supabaseBrowser().from("clans").delete().eq("id", c.id);
    if (error) toast.error(friendlyError(error)); else { toast.success("Clan removed."); load(); }
  }

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="clans" eyebrow="Recruitment" title="Clan directory"
        actions={user && !profile?.banned ? <Button onClick={() => setEdit("new")}><Plus className="h-4 w-4" />List your clan</Button> : undefined}>
        Clans looking for members. Filter by region, then reach out to the contact listed.
      </PageHeader>
      {!user && <LoginPrompt action="list your clan" />}
      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Region" className="w-auto" value={region} onChange={(e) => setRegion(e.target.value)} options={L.regions} placeholder="All regions" />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted"><input type="checkbox" checked={recruiting} onChange={(e) => setRecruiting(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />Recruiting only</label>
      </div>
      {items === null ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-72" /></div>
        : items.length === 0 ? <EmptyState title="No clans found">Try another region, or list your own clan.</EmptyState>
        : (
          <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => {
              const own = user?.id === c.user_id;
              return (
                <StaggerItem key={c.id} className="flex">
                  <TiltCard className="w-full p-5">
                    <div className="relative flex h-full flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-2xl font-extrabold uppercase leading-tight [overflow-wrap:anywhere]">{c.tag && <span className="text-accent">[{c.tag}] </span>}{c.name}</h3>
                        <Chip tone={c.recruiting ? "good" : "muted"}>{c.recruiting ? "Recruiting" : "Closed"}</Chip>
                      </div>
                      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                        <dt className="label leading-6">Region</dt><dd>{c.region}</dd>
                        <dt className="label leading-6">Min rank</dt><dd>{c.min_rank}</dd>
                        <dt className="label leading-6">Focus</dt><dd>{c.focus}</dd>
                        {c.languages && <><dt className="label leading-6">Languages</dt><dd>{c.languages}</dd></>}
                        <dt className="label leading-6">Contact</dt>
                        <dd className="flex min-w-0 items-center gap-2"><span className="select-all truncate">{c.contact}</span>
                          <button onClick={() => { navigator.clipboard?.writeText(c.contact).then(() => toast.success("Contact copied.")).catch(() => {}); }} className="text-muted hover:text-accent" aria-label="Copy contact"><Copy className="h-3.5 w-3.5" /></button></dd>
                      </dl>
                      {c.about && <p className="text-sm text-muted [overflow-wrap:anywhere]">{c.about}</p>}
                      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3">
                        <Byline p={c.profiles} at={c.created_at} />
                        <span className="ml-auto flex gap-2">
                          {own && <Button size="sm" variant="ghost" onClick={() => toggle(c)}>{c.recruiting ? "Close" : "Open"}</Button>}
                          {own && <Button size="sm" variant="outline" onClick={() => setEdit(c)}>Edit</Button>}
                          {(own || isStaff) && <ConfirmButton onConfirm={() => remove(c)} />}
                        </span>
                      </div>
                    </div>
                  </TiltCard>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}
      <ClanForm value={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />
    </div>
  );
}

function ClanForm({ value, onClose, onDone }: { value: Clan | "new" | null; onClose: () => void; onDone: () => void }) {
  const L = useLists();
  const { user } = useAuth();
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (value && value !== "new") setF({ name: value.name, tag: value.tag ?? "", region: value.region, min_rank: value.min_rank, focus: value.focus, languages: value.languages ?? "", contact: value.contact, about: value.about ?? "", recruiting: value.recruiting });
    else setF(EMPTY);
  }, [value]);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const row = { ...f, name: f.name.trim(), tag: f.tag.trim().toUpperCase() || null, languages: f.languages.trim() || null, contact: f.contact.trim(), about: f.about.trim() || null };
    const sb = supabaseBrowser();
    const { error } = value === "new" ? await sb.from("clans").insert({ ...row, user_id: user.id }) : await sb.from("clans").update(row).eq("id", (value as Clan).id);
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(value === "new" ? "Clan listed." : "Clan updated.");
    onDone();
  }

  return (
    <Modal open={!!value} onClose={onClose} title={value === "new" ? "List your clan" : "Edit clan"}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Clan name"><Input required minLength={2} maxLength={40} value={f.name} onChange={set("name")} /></Field>
        <Field label="Tag"><Input maxLength={8} placeholder="e.g. NXS" value={f.tag} onChange={set("tag")} className="uppercase" /></Field>
        <Field label="Region"><Select options={L.regions} value={f.region} onChange={set("region")} /></Field>
        <Field label="Minimum rank"><Select options={L.ranks} value={f.min_rank} onChange={set("min_rank")} /></Field>
        <Field label="Focus"><Select options={L.clanFocus} value={f.focus} onChange={set("focus")} /></Field>
        <Field label="Languages"><Input maxLength={60} placeholder="Arabic, French, English" value={f.languages} onChange={set("languages")} /></Field>
        <Field label="Contact (Discord, IGN…)" className="sm:col-span-2"><Input required minLength={2} maxLength={80} value={f.contact} onChange={set("contact")} /></Field>
        <Field label="About" className="sm:col-span-2"><Textarea maxLength={500} placeholder="Play times, requirements, clan war schedule" value={f.about} onChange={set("about")} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{value === "new" ? "List clan" : "Save changes"}</Button></div>
      </form>
    </Modal>
  );
}
