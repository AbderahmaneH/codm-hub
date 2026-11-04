"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { Button, Field, Input, Skeleton } from "@/components/ui";
import { useWeapons } from "@/lib/hooks";
import { CATEGORIES, TIERS } from "@/lib/constants";
import type { TierList } from "@/lib/types";
import { cn, friendlyError } from "@/lib/utils";

type Key = (typeof TIERS)[number]["key"];

export default function AdminTierList() {
  const { weapons } = useWeapons();
  const [t, setT] = useState<Record<Key, string[]> | null>(null);
  const [season, setSeason] = useState("");
  const [active, setActive] = useState<Key>("tier_s");
  const [cat, setCat] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabaseBrowser().from("tier_list").select("*").eq("id", 1).maybeSingle().then(({ data }: { data: TierList | null }) => {
      setT({ tier_s: data?.tier_s ?? [], tier_a: data?.tier_a ?? [], tier_b: data?.tier_b ?? [], tier_c: data?.tier_c ?? [], tier_d: data?.tier_d ?? [] });
      setSeason(data?.season ?? "");
    });
  }, []);

  const placed = useMemo(() => {
    const m = new Map<string, Key>();
    if (t) (Object.keys(t) as Key[]).forEach((k) => t[k].forEach((w) => m.set(w, k)));
    return m;
  }, [t]);

  function place(name: string) {
    if (!t) return;
    const cur = placed.get(name);
    const next = { ...t };
    (Object.keys(next) as Key[]).forEach((k) => { next[k] = next[k].filter((w) => w !== name); });
    if (cur !== active) next[active] = [...next[active], name];
    setT(next);
  }

  async function save() {
    if (!t) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("tier_list").update({ ...t, season: season.trim() || null, updated_at: new Date().toISOString() }).eq("id", 1);
    setBusy(false);
    if (error) toast.error(friendlyError(error)); else toast.success("Tier list published.");
  }

  if (!t) return <Skeleton className="h-96" />;
  const pool = weapons.filter((w) => !cat || w.category === cat);

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Tier list" actions={<Button onClick={save} loading={busy}>Publish tier list</Button>}>
        Pick a tier, then tap weapons to put them in it. Tap a weapon again to take it out.
      </AdminHeader>
      <Field label="Season label" className="max-w-md"><Input maxLength={60} placeholder="e.g. Season 10 2026" value={season} onChange={(e) => setSeason(e.target.value)} /></Field>

      <div className="flex flex-col gap-2">
        {TIERS.map((tier) => (
          <button key={tier.key} onClick={() => setActive(tier.key)}
            className={cn("grid min-h-[64px] grid-cols-[56px_1fr] overflow-hidden rounded-md border text-left transition-colors", active === tier.key ? "border-accent" : "border-line")}>
            <span className="grid place-items-center font-display text-3xl font-extrabold text-[#141408]" style={{ background: tier.color }}>{tier.label}</span>
            <span className="flex flex-wrap items-center gap-1.5 bg-panel p-2.5">
              {t[tier.key].length === 0 ? <span className="text-sm text-muted">{active === tier.key ? "Tap weapons below to add them here" : "Empty"}</span>
                : t[tier.key].map((w) => <motion.span layoutId={`w-${w}`} key={w} className="rounded border border-line bg-panel2 px-2.5 py-1 font-display text-sm font-bold uppercase">{w}</motion.span>)}
            </span>
          </button>
        ))}
      </div>

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="label mr-2">Adding to <b className="text-accent">{TIERS.find((x) => x.key === active)?.label} tier</b></span>
          {["", ...CATEGORIES.slice(0, 7)].map((c) => (
            <button key={c || "all"} onClick={() => setCat(c)} className={cn("chip", cat === c && "border-accent bg-accent/10 text-accent")}>{c || "All"}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {pool.map((w) => {
            const at = placed.get(w.name);
            const tier = TIERS.find((x) => x.key === at);
            return (
              <button key={w.id} onClick={() => place(w.name)}
                className={cn("flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-sm font-semibold transition-colors", at ? "border-line text-muted" : "border-line hover:border-accent/60")}>
                {tier && <span className="grid h-4 w-4 place-items-center rounded-sm font-display text-[10px] font-extrabold text-[#141408]" style={{ background: tier.color }}>{tier.label}</span>}
                {w.name}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
