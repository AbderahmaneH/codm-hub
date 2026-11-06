"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy, Minus, Plus, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { useContent } from "@/components/SiteProvider";
import { Button, Chip, ConfirmButton, Input, Select, Skeleton, Textarea } from "@/components/ui";
import { useKnowledge, useWeapons } from "@/lib/hooks";
import { DEFAULT_SLOT_NAMES, MAX_OPTIONS, ROLLABLE, SLOT_COUNT, optionCode, optionRange } from "@/lib/builds";
import type { Weapon } from "@/lib/types";
import { cn, friendlyError } from "@/lib/utils";

const zeros = () => Array(SLOT_COUNT).fill(0) as number[];
const letters = optionRange;

/** Target is a weapon id, or "class:<name>" for the class-wide fallback. */
type Target = { kind: "weapon"; weapon: Weapon } | { kind: "class"; category: string };

export default function AdminGunsmith() {
  const { weapons } = useWeapons(true);
  const { knowledge: k, ready, reload } = useKnowledge();
  const content = useContent();
  const saved = content.list("generator.slot_names");
  const slotNames = saved.length === SLOT_COUNT ? saved : DEFAULT_SLOT_NAMES;
  const rollable = useMemo(() => weapons.filter((w) => ROLLABLE.includes(w.category)), [weapons]);
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [target, setTarget] = useState<Target | null>(null);

  const done = (w: Weapon) => k.countsByWeapon.has(w.id);
  const list = rollable.filter((w) => (!cls || w.category === cls) && (!q || w.name.toLowerCase().includes(q.toLowerCase())));
  const doneCount = rollable.filter(done).length;

  if (target) return <Editor target={target} k={k} slotNames={slotNames} rollable={rollable} onBack={() => setTarget(null)} onSaved={reload} />;

  return (
    <div className="max-w-4xl">
      <AdminHeader title="Gunsmith data">
        For each gun, set how many options every Gunsmith slot has. The generator then only writes codes the game accepts.
        Open the gun in CODM&apos;s Gunsmith, tap each slot, and count the attachments in it.
      </AdminHeader>

      <div className="mb-4 flex items-center gap-3 rounded-md border border-line bg-panel p-4">
        <div className="flex-1">
          <p className="font-display text-lg font-bold uppercase">{doneCount} / {rollable.length} guns set up</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel2"><div className="h-full bg-good transition-all" style={{ width: `${rollable.length ? (doneCount / rollable.length) * 100 : 0}%` }} /></div>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Find a gun" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a gun" />
        </div>
        <Select aria-label="Class" className="w-auto" value={cls} onChange={(e) => setCls(e.target.value)} options={ROLLABLE} placeholder="All classes" />
      </div>

      {!ready ? <Skeleton className="h-96" /> : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((w) => {
              const c = k.countsByWeapon.get(w.id);
              return (
                <button key={w.id} onClick={() => setTarget({ kind: "weapon", weapon: w })}
                  className={cn("flex min-h-[64px] flex-col items-start justify-center rounded-md border px-3 py-2 text-left transition-colors",
                    c ? "border-good/40 bg-good/5 hover:border-good" : "border-line bg-panel hover:border-accent/60")}>
                  <span className="flex w-full items-center gap-1.5 font-display text-base font-bold uppercase">
                    <span className="truncate">{w.name}</span>{c && <Check className="h-4 w-4 shrink-0 text-good" />}
                  </span>
                  <span className="font-mono text-[11px] text-muted">{c ? `${c.filter(Boolean).length} slots · ${c.reduce((a, b) => a + b, 0)} options` : w.category}</span>
                </button>
              );
            })}
          </div>
          <details className="mt-6 rounded-md border border-line bg-panel p-4">
            <summary className="cursor-pointer font-semibold">Class defaults (for guns you haven&apos;t set up yet)</summary>
            <p className="mt-2 text-sm text-muted">Optional. Used for any gun in that class without its own setup.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ROLLABLE.map((c) => (
                <Button key={c} size="sm" variant="outline" onClick={() => setTarget({ kind: "class", category: c })}>
                  {c}{k.countsByClass.has(c) && <Check className="h-3.5 w-3.5 text-good" />}
                </Button>
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function Editor({ target, k, slotNames, rollable, onBack, onSaved }: {
  target: Target; k: ReturnType<typeof useKnowledge>["knowledge"]; slotNames: string[]; rollable: Weapon[]; onBack: () => void; onSaved: () => Promise<void>;
}) {
  const w = target.kind === "weapon" ? target.weapon : null;
  const existingCounts = w ? k.countsByWeapon.get(w.id) : k.countsByClass.get((target as { category: string }).category);
  const existingNames = w ? k.byWeapon.get(w.id) : k.byClass.get((target as { category: string }).category);
  const [counts, setCounts] = useState<number[]>(existingCounts ?? zeros());
  const [names, setNames] = useState<string[]>(Array.from({ length: SLOT_COUNT }, (_, i) => (existingNames?.[i] ?? []).join("\n")));
  const [openNames, setOpenNames] = useState<number | null>(null);
  const [copyFrom, setCopyFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const learned = w ? k.learned.get(w.id) : undefined;
  const title = w ? w.name : `All ${(target as { category: string }).category}s`;

  useEffect(() => { window.scrollTo({ top: 0 }); }, []);

  const bump = (i: number, d: number) => setCounts((c) => c.map((n, j) => (j === i ? Math.max(0, Math.min(MAX_OPTIONS, n + d)) : n)));

  function copy(id: string) {
    setCopyFrom(id);
    const c = k.countsByWeapon.get(Number(id));
    if (c) { setCounts([...c]); toast.success("Copied. Adjust anything that differs, then save."); }
  }

  async function save() {
    const slots = names.map((t, i) => t.split("\n").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, counts[i]));
    setBusy(true);
    const row = w ? { weapon_id: w.id } : { category: (target as { category: string }).category };
    const { error } = await supabaseBrowser().from("gunsmith_data")
      .upsert({ ...row, counts, slots, updated_at: new Date().toISOString() }, { onConflict: w ? "weapon_id" : "category" });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(`${title} saved. The generator uses it right away.`);
    await onSaved();
    onBack();
  }

  async function remove() {
    const q = supabaseBrowser().from("gunsmith_data").delete();
    const { error } = w ? await q.eq("weapon_id", w.id) : await q.eq("category", (target as { category: string }).category);
    if (error) return toast.error(friendlyError(error));
    toast.success("Removed.");
    await onSaved();
    onBack();
  }

  const others = rollable.filter((x) => x.id !== w?.id && k.countsByWeapon.has(x.id) && (!w || x.category === w.category));
  const example = counts.map((n, i) => (n ? `${i + 1}${optionCode(n)}` : "")).filter(Boolean).slice(0, 5).join("");

  return (
    <div className="max-w-3xl pb-28">
      <button onClick={onBack} className="mb-3 font-mono text-xs uppercase tracking-[.14em] text-muted hover:text-accent">← All guns</button>
      <AdminHeader title={title}>
        Tap + / − or type how many options each slot has. 0 means the gun doesn&apos;t have that slot. Past Z the game counts on with numbers (27th option = 10). In the code, slot 1 is the first pair (1A), slot 9 the last.
      </AdminHeader>

      {others.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Copy className="h-4 w-4 text-muted" />
          <Select aria-label="Copy from another gun" className="w-auto" value={copyFrom} onChange={(e) => copy(e.target.value)}
            options={others.map((x) => ({ value: String(x.id), label: x.name }))} placeholder="Copy from another gun…" />
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {counts.map((n, i) => {
          const seen = learned?.[i];
          return (
            <li key={i} className={cn("rounded-md border bg-panel transition-colors", n ? "border-line" : "border-line/50 opacity-70")}>
              <div className="flex items-center gap-3 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded bg-panel2 font-display text-xl font-extrabold text-accent">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{slotNames[i]}</p>
                  <p className="font-mono text-xs text-muted">
                    {n ? <>Letters <span className="text-accent">{letters(n)}</span></> : "Not on this gun"}
                    {seen?.size ? <span className="text-good"> · seen in codes: {[...seen].sort((a, b) => a - b).map((x) => optionCode(x)).join(" ")}</span> : null}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => bump(i, -1)} disabled={n === 0} aria-label={`Fewer options for slot ${i + 1}`}
                    className="grid h-11 w-11 place-items-center rounded border border-line text-fg active:scale-95 disabled:opacity-30"><Minus className="h-5 w-5" /></button>
                  <input type="number" inputMode="numeric" min={0} max={MAX_OPTIONS} value={n} aria-label={`Options in slot ${i + 1}`}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => { const v = Math.max(0, Math.min(MAX_OPTIONS, Math.floor(Number(e.target.value) || 0))); setCounts((c) => c.map((x, j) => (j === i ? v : x))); }}
                    className="h-11 w-12 rounded border border-line bg-bg text-center font-mono text-lg tabular [appearance:textfield] focus:border-accent focus:outline-none [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" onClick={() => bump(i, 1)} disabled={n >= MAX_OPTIONS} aria-label={`More options for slot ${i + 1}`}
                    className="grid h-11 w-11 place-items-center rounded border border-accent/60 bg-accent/10 text-accent active:scale-95 disabled:opacity-30"><Plus className="h-5 w-5" /></button>
                </div>
              </div>
              {n > 0 && (
                <div className="border-t border-dashed border-line px-3 py-2">
                  <button type="button" onClick={() => setOpenNames(openNames === i ? null : i)} className="flex w-full items-center gap-2 text-xs text-muted hover:text-fg">
                    <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", openNames === i && "rotate-180")} />
                    Attachment names (optional){names[i].trim() ? ` · ${names[i].split("\n").filter((x) => x.trim()).length} named` : ""}
                  </button>
                  <AnimatePresence initial={false}>
                    {openNames === i && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <Textarea rows={Math.min(8, n)} className="mt-2 font-mono text-sm" spellCheck={false} value={names[i]}
                          placeholder={Array.from({ length: Math.min(n, 3) }, (_, j) => `${optionCode(j + 1)}: attachment name`).join("\n")}
                          onChange={(e) => setNames(names.map((t, j) => (j === i ? e.target.value : t)))} aria-label={`Names for slot ${i + 1}`} />
                        <p className="mt-1 text-[11px] text-muted">One per line, top to bottom as in the game. Shown to players instead of &quot;Option C&quot;.</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Sticky save bar, thumb-reachable on phones */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 p-3 backdrop-blur lg:left-[250px]">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="label">Example code</p>
            <p className="truncate font-mono text-sm text-accent">{example ? `${w ? w.name.toUpperCase().replace(/\s+/g, "") : "GUN"}-${example}` : "Set at least one slot"}</p>
          </div>
          {(existingCounts || existingNames) && <ConfirmButton onConfirm={remove}><Trash2 className="h-4 w-4" /></ConfirmButton>}
          <Button onClick={save} loading={busy} disabled={!counts.some(Boolean)}><Save className="h-4 w-4" />Save</Button>
        </div>
      </div>
      {existingCounts && <Chip tone="good" className="mt-4"><Check className="h-3 w-3" />Saved data in use</Chip>}
    </div>
  );
}
