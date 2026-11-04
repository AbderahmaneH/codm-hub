"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { Button, Chip, ConfirmButton, Field, Input, Select } from "@/components/ui";
import { useWeapons } from "@/lib/hooks";
import { CATEGORIES } from "@/lib/constants";
import type { Weapon } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

export default function AdminWeapons() {
  const { weapons, reload } = useWeapons(true);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabaseBrowser().from("weapons").insert({ name: name.trim(), category });
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "That weapon is already in the list." : friendlyError(error));
    toast.success(`${name.trim()} added.`);
    setName("");
    reload();
  }
  async function toggle(w: Weapon) {
    const { error } = await supabaseBrowser().from("weapons").update({ active: !w.active }).eq("id", w.id);
    if (error) toast.error(friendlyError(error)); else reload();
  }
  async function remove(w: Weapon) {
    const { error } = await supabaseBrowser().from("weapons").delete().eq("id", w.id);
    if (error) toast.error(error.code === "23503" ? `${w.name} is used by loadouts or codes. Hide it instead.` : friendlyError(error));
    else reload();
  }

  const groups = CATEGORIES.map((c) => ({ c, list: weapons.filter((w) => w.category === c) })).filter((g) => g.list.length);

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Weapons">The weapon list used across loadouts, codes and the tier list. Add new guns when a season adds them. Hidden weapons stay on old posts but can&apos;t be picked for new ones.</AdminHeader>
      <form onSubmit={add} className="panel flex flex-wrap items-end gap-3 p-4">
        <Field label="Weapon name" className="min-w-0 flex-1 basis-56"><Input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Exact in-game name" /></Field>
        <Field label="Class" className="basis-48"><Select options={CATEGORIES} value={category} onChange={(e) => setCategory(e.target.value)} /></Field>
        <Button type="submit" loading={busy}><Plus className="h-4 w-4" />Add weapon</Button>
      </form>
      {groups.map((g) => (
        <section key={g.c} className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">{g.c} <span className="font-mono text-xs text-muted">{g.list.length}</span></h2>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {g.list.map((w) => (
              <div key={w.id} className="flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-2">
                <span className={`flex-1 truncate font-semibold ${w.active ? "" : "text-muted line-through"}`}>{w.name}</span>
                {!w.active && <Chip>Hidden</Chip>}
                <Button size="sm" variant="ghost" onClick={() => toggle(w)}>{w.active ? "Hide" : "Show"}</Button>
                <ConfirmButton onConfirm={() => remove(w)} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
