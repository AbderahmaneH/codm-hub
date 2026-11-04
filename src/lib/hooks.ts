"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "./supabase/client";
import type { Weapon } from "./types";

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
