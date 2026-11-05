"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Dices, Flag, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, Skeleton } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { LoginPrompt } from "@/components/LoginPrompt";
import { WeaponSelect } from "@/components/WeaponSelect";
import { Byline } from "@/components/Author";
import { BuildGenerator, buzz } from "@/components/BuildGenerator";
import { Scramble } from "@/components/Fx";
import { useWeapons } from "@/lib/hooks";
import { CATEGORIES, CODE_PATTERN, MODES } from "@/lib/constants";
import type { LoadoutCode } from "@/lib/types";
import { cn, friendlyError } from "@/lib/utils";

const CODE_AUTHOR = "profiles!loadout_codes_user_id_fkey(username, ign, clan_tag)";

export default function GeneratorPage() {
  const { user, profile } = useAuth();
  const { weapons } = useWeapons();
  const [pool, setPool] = useState<LoadoutCode[] | null>(null);
  const [filters, setFilters] = useState({ category: "", weapon: "", mode: "" });
  const [shown, setShown] = useState<LoadoutCode | null>(null);
  const [rolling, setRolling] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [mine, setMine] = useState<LoadoutCode[]>([]);
  const lastId = useRef<string | null>(null);
  const [tab, setTab] = useState<"build" | "codes">("build");

  const loadPool = useCallback(async () => {
    let q = supabaseBrowser().from("loadout_codes").select(`*, weapons!inner(name, category), ${CODE_AUTHOR}`).eq("status", "approved");
    if (filters.weapon) q = q.eq("weapon_id", Number(filters.weapon));
    else if (filters.category) q = q.eq("weapons.category", filters.category);
    if (filters.mode) q = q.in("mode", [filters.mode, "Both"]);
    const { data, error } = await q.order("created_at", { ascending: false }).limit(500);
    if (error) toast.error(friendlyError(error));
    setPool((data as LoadoutCode[]) ?? []);
  }, [filters]);

  const loadMine = useCallback(async () => {
    if (!user) return setMine([]);
    const { data } = await supabaseBrowser().from("loadout_codes").select("*, weapons(name, category)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
    setMine((data as LoadoutCode[]) ?? []);
  }, [user]);

  useEffect(() => { setPool(null); setShown(null); loadPool(); }, [loadPool]);
  useEffect(() => { loadMine(); }, [loadMine]);

  function roll() {
    if (!pool?.length || rolling) return;
    setRolling(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let final = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) while (final.id === lastId.current) final = pool[Math.floor(Math.random() * pool.length)];
    lastId.current = final.id;
    if (reduce || pool.length === 1) { setShown(final); setRolling(false); return; }
    const steps = 14;
    let i = 0;
    const tick = () => {
      i++;
      if (i >= steps) { setShown(final); setRolling(false); buzz([25, 30, 40]); return; }
      buzz(4);
      setShown(pool[Math.floor(Math.random() * pool.length)]);
      setTimeout(tick, 40 + i * i * 2.2);
    };
    tick();
  }

  async function report(c: LoadoutCode) {
    if (!user) return;
    const { error } = await supabaseBrowser().from("code_reports").insert({ code_id: c.id, user_id: user.id, reason: "Does not import" });
    if (error) toast.error(error.code === "23505" ? "You already reported this code." : friendlyError(error));
    else toast.success("Thanks. Staff will re-check this code.");
  }

  const setF = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLSelectElement>) => setFilters({ ...filters, [k]: e.target.value, ...(k === "category" ? { weapon: "" } : {}) });
  const weaponOpts = weapons.filter((w) => !filters.category || w.category === filters.category).map((w) => ({ value: String(w.id), label: w.name }));

  return (
    <div className="wrap flex flex-col gap-10 py-12">
      <PageHeader page="generator" eyebrow="Random loadout" title="Loadout generator"
        actions={tab === "codes" && user && !profile?.banned ? <Button variant="outline" onClick={() => setSubmitOpen(true)}><Plus className="h-4 w-4" />Submit a code</Button> : undefined}>
        Generate a random build with a shareable code, or roll a real in-game code that members shared and staff tested.
      </PageHeader>

      <div className="flex gap-1 self-start rounded-md border border-line bg-panel p-1" role="tablist">
        {([["build", "Build generator"], ["codes", "In-game codes"]] as const).map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
            className={cn("relative rounded px-4 py-2 font-display text-sm font-bold uppercase tracking-[.1em]", tab === v ? "text-accent" : "text-muted hover:text-fg")}>
            {tab === v && <motion.span layoutId="gen-tab" className="absolute inset-0 rounded bg-accent/10" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>

      {tab === "build" ? <BuildGenerator /> : <>
      {/* MACHINE */}
      <section className="bracket relative overflow-hidden border border-line bg-panel">
        <div className="grid-bg absolute inset-0 opacity-40" />
        <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-[280px_1fr]">
          <div className="flex flex-col gap-3">
            <span className="label">Filters (optional)</span>
            <Select aria-label="Weapon class" value={filters.category} onChange={setF("category")} options={CATEGORIES.slice(0, 7)} placeholder="Any class" />
            <Select aria-label="Weapon" value={filters.weapon} onChange={setF("weapon")} options={weaponOpts} placeholder="Any weapon" />
            <Select aria-label="Mode" value={filters.mode} onChange={setF("mode")} options={["Multiplayer", "Battle Royale"]} placeholder="Any mode" />
            <p className="font-mono text-xs text-muted">{pool === null ? "Loading codes…" : `${pool.length} code${pool.length === 1 ? "" : "s"} match`}</p>
            <Button size="lg" onClick={roll} disabled={!pool?.length} loading={rolling} className="mt-2">
              <motion.span animate={rolling ? { rotate: 360 } : { rotate: 0 }} transition={rolling ? { repeat: Infinity, duration: 0.5, ease: "linear" } : {}}><Dices className="h-5 w-5" /></motion.span>
              {rolling ? "Rolling" : shown ? "Roll again" : "Roll a loadout"}
            </Button>
          </div>

          <div className="flex min-h-[240px] min-w-0 flex-col items-center justify-center gap-5 rounded-md border border-line bg-bg/80 p-6 text-center">
            {pool === null ? <Skeleton className="h-24 w-full max-w-md" /> : pool.length === 0 ? (
              <div className="flex flex-col items-center gap-2">
                <p className="font-display text-xl font-bold uppercase">No codes yet for these filters</p>
                <p className="max-w-sm text-sm text-muted">Clear the filters, or submit a code from your own Gunsmith so others can roll it.</p>
              </div>
            ) : !shown ? (
              <div className="flex flex-col items-center gap-3">
                <motion.div animate={{ rotate: [0, -8, 8, 0] }} transition={{ repeat: Infinity, duration: 2.4, repeatDelay: 1 }}><Dices className="h-14 w-14 text-accent" /></motion.div>
                <p className="font-display text-2xl font-bold uppercase tracking-wide">Press roll</p>
                <p className="text-sm text-muted">You&apos;ll get a random code from {pool.length} approved loadout{pool.length === 1 ? "" : "s"}.</p>
              </div>
            ) : (
              <>
                <div className="h-[46px] overflow-hidden">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.p key={shown.id + (rolling ? Math.random() : "")} initial={{ y: 40, opacity: 0, filter: "blur(4px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }} exit={{ y: -40, opacity: 0 }} transition={{ duration: rolling ? 0.08 : 0.25 }}
                      className="font-display text-4xl font-extrabold uppercase">{shown.weapons?.name}</motion.p>
                  </AnimatePresence>
                </div>
                <motion.div layout className={cn("w-full max-w-xl rounded border px-4 py-4 transition-colors", rolling ? "border-line" : "border-accent/60 shadow-[0_0_40px_-12px_rgba(255,178,28,.6)]")}>
                  <code className={cn("block select-all break-all font-mono text-2xl tracking-[.08em] sm:text-3xl", rolling ? "text-muted" : "text-accent")}>{rolling ? shown.code : <Scramble text={shown.code} duration={700} />}</code>
                </motion.div>
                {!rolling && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-4">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Chip tone="accent">{shown.weapons?.category}</Chip><Chip>{shown.mode}</Chip>
                      <Chip tone="good"><ShieldCheck className="h-3 w-3" />Approved</Chip>
                    </div>
                    {shown.note && <p className="max-w-md text-sm text-muted [overflow-wrap:anywhere]">{shown.note}</p>}
                    <CopyButton text={shown.code} big label="Copy code" />
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Byline p={shown.profiles} at={shown.created_at} />
                      {user && <button onClick={() => report(shown)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-bad"><Flag className="h-3.5 w-3.5" />Code not working?</button>}
                    </div>
                  </motion.div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["1", "Copy", "Roll a loadout and tap Copy code."],
          ["2", "Import", "In CODM, open Gunsmith, choose Import and paste the code."],
          ["3", "Report", "If a code no longer imports (for example after a patch), report it so staff can re-check it."],
        ].map(([n, t, d]) => (
          <div key={n} className="flex gap-4 rounded-md border border-line bg-panel p-5">
            <span className="font-display text-4xl font-extrabold text-accent/40">{n}</span>
            <div><p className="font-display text-lg font-bold uppercase tracking-wide">{t}</p><p className="text-sm text-muted">{d}</p></div>
          </div>
        ))}
      </section>

      {!user && <LoginPrompt action="submit codes from your own Gunsmith" />}

      {user && mine.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="h-display text-2xl">My submitted codes</h2>
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-panel2 text-left"><tr>{["Weapon", "Code", "Mode", "Status", ""].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
              <tbody>
                {mine.map((c) => (
                  <tr key={c.id} className="border-t border-line">
                    <td className="px-4 py-3 font-semibold">{c.weapons?.name}</td>
                    <td className="px-4 py-3 font-mono">{c.code}</td>
                    <td className="px-4 py-3 text-muted">{c.mode}</td>
                    <td className="px-4 py-3"><Chip tone={c.status === "approved" ? "good" : c.status === "rejected" ? "bad" : "accent"}>{c.status === "pending" ? "Waiting for review" : c.status}</Chip></td>
                    <td className="px-4 py-3 text-right">{c.status !== "approved" && <ConfirmButton onConfirm={async () => {
                      const { error } = await supabaseBrowser().from("loadout_codes").delete().eq("id", c.id);
                      if (error) toast.error(friendlyError(error)); else loadMine();
                    }} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <SubmitCode open={submitOpen} onClose={() => setSubmitOpen(false)} onDone={() => { setSubmitOpen(false); loadMine(); }} />
      {pool && pool.length > 0 && <Library pool={pool} />}
      </>}
    </div>
  );
}

function Library({ pool }: { pool: LoadoutCode[] }) {
  const [n, setN] = useState(12);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="h-display text-2xl">Code library</h2>
      {pool.length === 0 ? <EmptyState title="No codes yet" /> : (
        <div className="grid gap-2 md:grid-cols-2">
          {pool.slice(0, n).map((c) => (
            <div key={c.id} className="flex min-w-0 items-center gap-3 rounded-md border border-line bg-panel px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold uppercase tracking-wide">{c.weapons?.name} <span className="font-body text-xs font-normal normal-case text-muted">· {c.mode}</span></p>
                <code className="block truncate font-mono text-sm text-accent">{c.code}</code>
              </div>
              <CopyButton text={c.code} />
            </div>
          ))}
        </div>
      )}
      {n < pool.length && <Button variant="outline" className="self-center" onClick={() => setN(n + 24)}>Show more</Button>}
    </section>
  );
}

function SubmitCode({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const { weapons } = useWeapons();
  const [f, setF] = useState({ weapon: "", code: "", mode: "Multiplayer", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const code = f.code.trim().replace(/\s+/g, " ");
    if (!CODE_PATTERN.test(code)) return setError("That doesn't look like a loadout code. Paste it exactly as the game shows it, for example AK117-1C2C5E6A9A.");
    setBusy(true); setError("");
    const { error } = await supabaseBrowser().from("loadout_codes").insert({ weapon_id: Number(f.weapon), code, mode: f.mode, note: f.note.trim() || null, user_id: user.id });
    setBusy(false);
    if (error) return setError(error.code === "23505" ? "This code is already in the library or waiting for review." : friendlyError(error));
    toast.success("Code submitted. Staff will test it in-game before it goes live.");
    setF({ weapon: "", code: "", mode: "Multiplayer", note: "" });
    onDone();
  }

  return (
    <Modal open={open} onClose={onClose} title="Submit a loadout code">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-muted">In CODM, open the weapon&apos;s Gunsmith, tap Share and copy the code. Paste it here exactly as shown. Staff test every code before it appears in the generator.</p>
        <Field label="Loadout code"><Input required className="font-mono uppercase tracking-wider" placeholder="AK117-1C2C5E6A9A" maxLength={60} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weapon"><WeaponSelect weapons={weapons} value={f.weapon} onChange={(v) => setF({ ...f, weapon: v })} required /></Field>
          <Field label="Mode"><Select options={MODES} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} /></Field>
        </div>
        <Field label="Note (optional)"><Input maxLength={160} placeholder="e.g. Fast ADS build for Hardpoint" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Submit for review</Button></div>
      </form>
    </Modal>
  );
}
