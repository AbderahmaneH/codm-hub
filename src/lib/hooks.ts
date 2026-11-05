"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useContent } from "@/components/SiteProvider";
import { supabaseBrowser } from "./supabase/client";
import type { Weapon } from "./types";
import { EMPTY_KNOWLEDGE, buildKnowledge, type GunsmithRow, type Knowledge } from "./builds";

/** IDs the current user has upvoted in a votes table. */
export function useMyVotes(table: "loadout_votes" | "clip_votes" | "post_votes", column: "loadout_id" | "clip_id" | "post_id", userId: string | undefined) {
  const [set, setSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!userId) { setSet(new Set()); return; }
    supabaseBrowser().from(table).select(column).eq("user_id", userId).limit(2000)
      .then(({ data }: { data: Record<string, string>[] | null }) => setSet(new Set((data ?? []).map((r) => r[column]))));
  }, [table, column, userId]);
  const toggle = useCallback((id: string, on: boolean) => {
    setSet((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  }, []);
  return { voted: set, toggle };
}

let weaponCache: Weapon[] | null = null;
export function useWeapons(includeHidden = false) {
  const [weapons, setWeapons] = useState<Weapon[]>(weaponCache ?? []);
  const reload = useCallback(async () => {
    const { data } = await supabaseBrowser().from("weapons").select("id, name, category, active").order("category").order("name");
    weaponCache = (data as Weapon[]) ?? [];
    setWeapons(weaponCache);
  }, []);
  useEffect(() => { if (!weaponCache) reload(); }, [reload]);
  return { weapons: includeHidden ? weapons : weapons.filter((w) => w.active), reload };
}

let knowledgeCache: { at: number; k: Knowledge } | null = null;
/** What the build generator knows: approved in-game codes plus staff Gunsmith data. Cached 5 minutes. */
export function useKnowledge() {
  const [k, setK] = useState<Knowledge | null>(knowledgeCache?.k ?? null);
  const reload = useCallback(async () => {
    const sb = supabaseBrowser();
    const [codes, rows] = await Promise.all([
      sb.from("loadout_codes").select("code, weapon_id").eq("status", "approved").limit(5000),
      sb.from("gunsmith_data").select("weapon_id, category, slots"),
    ]);
    const next = buildKnowledge((codes.data as { code: string; weapon_id: number }[]) ?? [], (rows.data as GunsmithRow[]) ?? []);
    knowledgeCache = { at: Date.now(), k: next };
    setK(next);
  }, []);
  useEffect(() => { if (!knowledgeCache || Date.now() - knowledgeCache.at > 300_000) reload(); }, [reload]);
  return { knowledge: k ?? EMPTY_KNOWLEDGE, ready: !!k, reload };
}

/** Dropdown lists admins can edit in Dashboard → Site content. */
export function useLists() {
  const c = useContent();
  return useMemo(() => ({
    ranks: c.list("lists.ranks"), regions: c.list("lists.regions"), lfgModes: c.list("lists.lfg_modes"), clanFocus: c.list("lists.clan_focus"),
  }), [c]);
}
