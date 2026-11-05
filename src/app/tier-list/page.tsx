"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { supabaseBrowser } from "@/lib/supabase/client";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { TIERS } from "@/lib/constants";
import type { TierList } from "@/lib/types";

export default function TierListPage() {
  const [t, setT] = useState<TierList | null | undefined>(undefined);
  useEffect(() => { supabaseBrowser().from("tier_list").select("*").eq("id", 1).maybeSingle().then(({ data }: { data: TierList | null }) => setT(data)); }, []);
  const hasAny = t && TIERS.some((x) => (t[x.key] ?? []).length > 0);

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="tier-list" eyebrow="Meta report" title="Weapon tier list">
        {t?.season ? `Our community's ranking for ${t.season}.` : "Our community's ranking of the current meta."} Staff update it after each balance patch.
      </PageHeader>
      {t === undefined ? <div className="flex flex-col gap-2">{TIERS.map((x) => <Skeleton key={x.key} className="h-20" />)}</div>
        : !hasAny ? <EmptyState title="Tier list coming soon">Staff will post the current meta ranking here.</EmptyState>
        : (
          <div className="flex flex-col gap-2">
            {TIERS.map((tier, i) => (
              <motion.div key={tier.key} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07, type: "spring", stiffness: 200, damping: 24 }}
                className="grid min-h-[84px] grid-cols-[64px_1fr] overflow-hidden rounded-md border border-line bg-panel sm:grid-cols-[88px_1fr]">
                <div className="grid place-items-center font-display text-4xl font-extrabold text-[#141408] sm:text-5xl" style={{ background: tier.color }}>{tier.label}</div>
                <div className="flex flex-wrap items-center gap-2 p-3">
                  {(t![tier.key] ?? []).length === 0 ? <span className="text-sm text-muted">—</span> : t![tier.key].map((w, j) => (
                    <motion.span key={w} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.07 + j * 0.03 + 0.15 }}
                      whileHover={{ y: -2 }} className="rounded border border-line bg-panel2 px-3 py-1.5 font-display text-base font-bold uppercase tracking-wide">{w}</motion.span>
                  ))}
                </div>
              </motion.div>
            ))}
            {t?.updated_at && <p className="mt-2 font-mono text-xs text-muted">Last updated {new Date(t.updated_at).toLocaleDateString()}</p>}
          </div>
        )}
    </div>
  );
}
