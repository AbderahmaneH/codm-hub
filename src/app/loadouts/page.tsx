"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid, Textarea } from "@/components/ui";
import { LoadoutCard } from "@/components/LoadoutCard";
import { LoginPrompt } from "@/components/LoginPrompt";
import { FileDrop } from "@/components/FileDrop";
import { WeaponSelect } from "@/components/WeaponSelect";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { useMyVotes, useWeapons } from "@/lib/hooks";
import { CATEGORIES, MAX_SCREENSHOT_RAW_MB, MODES, PLAYSTYLES } from "@/lib/constants";
import type { Loadout } from "@/lib/types";
import { author, friendlyError, removeMedia, uploadMedia } from "@/lib/utils";

const PAGE = 24;

export default function LoadoutsPage() {
  const { user, profile, isStaff } = useAuth();
  const { weapons } = useWeapons();
  const { voted, toggle } = useMyVotes("loadout_votes", "loadout_id", user?.id);
  const [items, setItems] = useState<Loadout[] | null>(null);
  const [more, setMore] = useState(false);
  const [filters, setFilters] = useState({ mode: "", category: "", weapon: "", playstyle: "", sort: "top", q: "" });
  const [open, setOpen] = useState(false);

  const load = useCallback(async (offset = 0) => {
    const sb = supabaseBrowser();
    let q = sb.from("loadouts").select(`*, weapons!inner(name, category), ${author("loadouts")}`);
    if (filters.mode) q = q.in("mode", [filters.mode, "Both"]);
    if (filters.playstyle) q = q.eq("playstyle", filters.playstyle);
    if (filters.weapon) q = q.eq("weapon_id", Number(filters.weapon));
    else if (filters.category) q = q.eq("weapons.category", filters.category);
    if (filters.q.trim()) q = q.ilike("title", `%${filters.q.trim().replace(/[%_]/g, "")}%`);
    q = filters.sort === "new" ? q.order("created_at", { ascending: false }) : q.order("vote_count", { ascending: false }).order("created_at", { ascending: false });
    const { data, error } = await q.range(offset, offset + PAGE - 1);
    if (error) { toast.error(friendlyError(error)); setItems((p) => p ?? []); return; }
    const rows = (data as Loadout[]) ?? [];
    setItems((prev) => (offset === 0 ? rows : [...(prev ?? []), ...rows]));
    setMore(rows.length === PAGE);
  }, [filters]);

  useEffect(() => { setItems(null); const t = setTimeout(() => load(0), filters.q ? 300 : 0); return () => clearTimeout(t); }, [load, filters.q]);

  async function remove(l: Loadout) {
    const { error } = await supabaseBrowser().from("loadouts").delete().eq("id", l.id);
    if (error) return toast.error(friendlyError(error));
    await removeMedia("screenshots", l.screenshot_path);
    setItems((p) => (p ?? []).filter((x) => x.id !== l.id));
    toast.success("Loadout deleted.");
  }

  const setF = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => setFilters({ ...filters, [k]: e.target.value, ...(k === "category" ? { weapon: "" } : {}) });
  const weaponOpts = weapons.filter((w) => !filters.category || w.category === filters.category).map((w) => ({ value: String(w.id), label: w.name }));

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="loadouts" eyebrow="Gunsmith" title="Community loadouts"
        actions={user && !profile?.banned ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Share a loadout</Button> : undefined}>
        Every build is a screenshot of a member&apos;s real Gunsmith screen, so the attachments are always exact. Upvote what works for you.
      </PageHeader>
      {!user && <LoginPrompt action="share your loadouts and upvote builds" />}

      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <div className="relative sm:col-span-3 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input placeholder="Search build names" value={filters.q} onChange={setF("q")} className="pl-9" aria-label="Search builds" />
        </div>
        <Select aria-label="Weapon class" value={filters.category} onChange={setF("category")} options={CATEGORIES} placeholder="All classes" />
        <Select aria-label="Weapon" value={filters.weapon} onChange={setF("weapon")} options={weaponOpts} placeholder="All weapons" />
        <Select aria-label="Mode" value={filters.mode} onChange={setF("mode")} options={["Multiplayer", "Battle Royale"]} placeholder="All modes" />
        <Select aria-label="Sort" value={filters.sort} onChange={setF("sort")} options={[{ value: "top", label: "Most upvoted" }, { value: "new", label: "Newest" }]} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {["", ...PLAYSTYLES].map((p) => (
          <button key={p || "all"} onClick={() => setFilters({ ...filters, playstyle: p })}
            className={`chip cursor-pointer transition-colors ${filters.playstyle === p ? "border-accent bg-accent/10 text-accent" : "hover:text-fg"}`}>{p || "All playstyles"}</button>
        ))}
      </div>

      {items === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-96" /></div>
      ) : items.length === 0 ? (
        <EmptyState title="No loadouts found" action={user ? <Button onClick={() => setOpen(true)}>Share the first build</Button> : undefined}>
          Try different filters, or post your own build with a screenshot of your Gunsmith screen.
        </EmptyState>
      ) : (
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => (
            <StaggerItem key={l.id} className="flex">
              <div className="flex w-full">
                <LoadoutCard l={l} voted={voted.has(l.id)}
                  onVote={(v, n) => { toggle(l.id, v); setItems((p) => (p ?? []).map((x) => (x.id === l.id ? { ...x, vote_count: n } : x))); }}
                  actions={(user?.id === l.user_id || isStaff) ? <ConfirmButton onConfirm={() => remove(l)} /> : undefined} />
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      )}
      {more && <div className="flex justify-center"><Button variant="outline" onClick={() => load(items?.length ?? 0)}>Load more</Button></div>}

      <ShareLoadout open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(0); }} />
    </div>
  );
}

function ShareLoadout({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const { weapons } = useWeapons();
  const [f, setF] = useState({ weapon: "", title: "", mode: "Multiplayer", playstyle: "All-round", notes: "" });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!file) return setError("Add a screenshot of your Gunsmith screen.");
    setBusy(true); setError("");
    let path = "";
    try {
      path = await uploadMedia("screenshots", user.id, file);
      const { error } = await supabaseBrowser().from("loadouts").insert({
        weapon_id: Number(f.weapon), title: f.title.trim(), mode: f.mode, playstyle: f.playstyle, notes: f.notes.trim() || null, screenshot_path: path, user_id: user.id,
      });
      if (error) throw error;
      toast.success("Loadout posted.");
      setF({ weapon: "", title: "", mode: "Multiplayer", playstyle: "All-round", notes: "" }); setFile(null);
      onDone();
    } catch (err) {
      if (path) await removeMedia("screenshots", path);
      setError(friendlyError(err));
    } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Share a loadout">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FileDrop kind="image" file={file} maxMb={MAX_SCREENSHOT_RAW_MB} onFile={(fl, err) => { setFile(fl); setError(err ?? ""); }} />
        <p className="-mt-2 text-xs text-muted">Take the screenshot on the Gunsmith screen so every attachment is visible.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weapon"><WeaponSelect weapons={weapons} value={f.weapon} onChange={(v) => setF({ ...f, weapon: v })} required /></Field>
          <Field label="Build name"><Input required minLength={2} maxLength={60} placeholder="e.g. Zero-recoil laser" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Mode"><Select options={MODES} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} /></Field>
          <Field label="Playstyle"><Select options={PLAYSTYLES} value={f.playstyle} onChange={(e) => setF({ ...f, playstyle: e.target.value })} /></Field>
        </div>
        <Field label="Notes (optional)"><Textarea maxLength={600} placeholder="Perks, operator skill, why it works, when to use it" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Post loadout</Button></div>
      </form>
    </Modal>
  );
}
