"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { useContent } from "@/components/SiteProvider";
import { Button, Chip, ConfirmButton, Field, Select, Skeleton, Textarea } from "@/components/ui";
import { useKnowledge, useWeapons } from "@/lib/hooks";
import { DEFAULT_SLOT_NAMES, ROLLABLE, SLOT_COUNT, trustedSlots } from "@/lib/builds";
import { friendlyError } from "@/lib/utils";

const empty = () => Array.from({ length: SLOT_COUNT }, () => "");

export default function AdminGunsmith() {
  const { weapons } = useWeapons(true);
  const { knowledge: k, ready, reload } = useKnowledge();
  const content = useContent();
  const saved = content.list("generator.slot_names");
  const slotNames = saved.length === SLOT_COUNT ? saved : DEFAULT_SLOT_NAMES;
  const rollable = useMemo(() => weapons.filter((w) => ROLLABLE.includes(w.category)), [weapons]);
  const [target, setTarget] = useState("");
  const [text, setText] = useState<string[]>(empty());
  const [busy, setBusy] = useState(false);

  const isClass = target.startsWith("class:");
  const weapon = isClass ? null : rollable.find((w) => String(w.id) === target) ?? null;
  const category = isClass ? target.slice(6) : null;

  useEffect(() => {
    const lists = weapon ? k.byWeapon.get(weapon.id) : category ? k.byClass.get(category) : undefined;
    setText(lists ? Array.from({ length: SLOT_COUNT }, (_, i) => (lists[i] ?? []).join("\n")) : empty());
  }, [target, weapon, category, k]);

  async function save() {
    if (!weapon && !category) return;
    const slots = text.map((t) => t.split("\n").map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 26));
    setBusy(true);
    const sb = supabaseBrowser();
    const row = weapon ? { weapon_id: weapon.id, slots } : { category, slots };
    const { error } = await sb.from("gunsmith_data").upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: weapon ? "weapon_id" : "category" });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success("Saved. The generator uses it right away.");
    reload();
  }

  async function remove() {
    const q = supabaseBrowser().from("gunsmith_data").delete();
    const { error } = weapon ? await q.eq("weapon_id", weapon.id) : await q.eq("category", category!);
    if (error) return toast.error(friendlyError(error));
    toast.success("Removed.");
    reload();
  }

  const options = [
    ...ROLLABLE.map((c) => ({ value: `class:${c}`, label: `All ${c}s (fallback)` })),
    ...rollable.map((w) => {
      const n = trustedSlots(k, w);
      return { value: String(w.id), label: `${w.name}${k.byWeapon.has(w.id) ? " ✓" : ""}${n ? ` · ${n}/9 slots known` : ""}` };
    }),
  ];
  const learned = weapon ? k.learned.get(weapon.id) : undefined;
  const hasRow = weapon ? k.byWeapon.has(weapon.id) : category ? k.byClass.has(category) : false;

  return (
    <div className="max-w-5xl">
      <AdminHeader title="Gunsmith data">
        Teach the build generator a weapon&apos;s real attachments so its codes import. Open the weapon in CODM&apos;s Gunsmith and type each slot&apos;s attachments
        top to bottom, one per line. The first line is A, the second B, and so on. Leave a slot empty if the weapon doesn&apos;t have it.
      </AdminHeader>

      <div className="mb-5 grid gap-3 rounded-md border border-line bg-panel p-4 text-sm text-muted sm:grid-cols-3">
        <p><b className="text-fg">Approved codes teach it too.</b> Every code you approve under Loadout codes shows which slot and letter pairs work for that weapon.</p>
        <p><b className="text-fg">Slot order</b> follows the code: slot 1 is the first pair (1A). Rename slots in Site content if yours differ.</p>
        <p><b className="text-fg">Class fallback</b> limits which slots a class can use when a weapon has no data of its own.</p>
      </div>

      <Field label="Weapon" className="mb-5 max-w-md">
        <Select options={options} placeholder="Choose a weapon or class" value={target} onChange={(e) => setTarget(e.target.value)} />
      </Field>

      {!ready ? <Skeleton className="h-96" /> : !target ? null : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: SLOT_COUNT }, (_, i) => {
              const seen = learned?.[i];
              return (
                <Field key={i} label={`${i + 1} · ${slotNames[i]}`}
                  hint={seen?.size ? `Seen in approved codes: ${[...seen].sort((a, b) => a - b).map((n) => String.fromCharCode(64 + n)).join(", ")}` : undefined}>
                  <Textarea rows={6} className="font-mono text-sm" placeholder={"A first attachment\nB second attachment\n…"} value={text[i]}
                    onChange={(e) => setText(text.map((t, j) => (j === i ? e.target.value : t)))} spellCheck={false} />
                </Field>
              );
            })}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={save} loading={busy}><Save className="h-4 w-4" />Save</Button>
            {hasRow && <ConfirmButton onConfirm={remove}><Trash2 className="h-4 w-4" />Remove data</ConfirmButton>}
            {hasRow && <Chip tone="good"><Check className="h-3 w-3" />Saved data in use</Chip>}
          </div>
        </>
      )}
    </div>
  );
}
