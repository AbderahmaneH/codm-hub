"use client";

import type { Weapon } from "@/lib/types";
import { cn } from "@/lib/utils";

export function WeaponSelect({ weapons, value, onChange, required, placeholder = "Choose a weapon", className, id }: {
  weapons: Weapon[]; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string; className?: string; id?: string;
}) {
  const groups = weapons.reduce<Record<string, Weapon[]>>((acc, w) => { (acc[w.category] ||= []).push(w); return acc; }, {});
  return (
    <select id={id} required={required} value={value} onChange={(e) => onChange(e.target.value)} className={cn("field", className)}>
      <option value="">{placeholder}</option>
      {Object.entries(groups).map(([cat, ws]) => (
        <optgroup key={cat} label={cat}>{ws.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</optgroup>
      ))}
    </select>
  );
}
