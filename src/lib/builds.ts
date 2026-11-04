import type { Weapon } from "./types";

/** Gunsmith slots in in-game order. Attachment names are common CODM ones; exact names differ a little per weapon. */
export const SLOTS = ["Muzzle", "Barrel", "Optic", "Stock", "Perk", "Laser", "Underbarrel", "Ammunition", "Rear grip"] as const;
export type Slot = (typeof SLOTS)[number];

const BASE: Record<Slot, string[]> = {
  Muzzle: ["Monolithic Suppressor", "Agency Suppressor", "Tactical Suppressor", "Light Suppressor", "Flash Guard", "Muzzle Brake", "Compensator"],
  Barrel: ["MIP Light Barrel", "OWC Marksman Barrel", "RTC Long Range Barrel", "YKM Light Barrel", "Task Force Barrel", "Ranger Barrel", "Short Barrel"],
  Optic: ["Red Dot Sight 1", "Red Dot Sight 4", "Holographic Sight 1", "Classic Red Dot", "Hybrid Sight", "Tactical Scope"],
  Stock: ["YKM Combat Stock", "RTC Steady Stock", "OWC Skeleton Stock", "MIP Strike Stock", "Agency Light Stock", "No Stock"],
  Perk: ["Sleight of Hand", "Toughness", "FMJ", "Disable", "Long Shot", "Wounding"],
  Laser: ["OWC Laser - Tactical", "MIP Laser 5mW", "RTC Laser 1mW", "Tactical Laser"],
  Underbarrel: ["Merc Foregrip", "Strike Foregrip", "Operator Foregrip", "Ranger Foregrip", "Tactical Foregrip A", "Bipod"],
  Ammunition: ["Extended Mag A", "Large Extended Mag A", "Large Extended Mag B", "Fast Reload Mag", "Extended Mag"],
  "Rear grip": ["Granulated Grip Tape", "Stippled Grip Tape", "Rubberized Grip Tape", "Sniper Grip"],
};

const OVERRIDES: Partial<Record<string, Partial<Record<Slot, string[]>>>> = {
  Sniper: { Optic: ["Sniper Scope", "Variable Zoom", "Thermal Scope", "Tactical Scope", "Iron Sights"], Perk: ["Sleight of Hand", "Toughness", "FMJ", "Long Shot", "Disable"] },
  Marksman: { Optic: ["Tactical Scope", "Hybrid Sight", "Variable Zoom", "Red Dot Sight 1"] },
  Shotgun: { Ammunition: ["Extended Tube", "Fast Reload Tube", "Slug Rounds", "Dragon's Breath"], Optic: ["Red Dot Sight 1", "Holographic Sight 1", "Classic Red Dot"] },
  LMG: { Ammunition: ["Extended Drum", "Fast Reload Drum", "Light Mag", "Extended Mag"] },
  Pistol: { Stock: ["No Stock"], Underbarrel: ["None"], Optic: ["Red Dot Sight 1", "Holographic Sight 1"] },
};

export const ROLLABLE = ["Assault rifle", "SMG", "Sniper", "Marksman", "LMG", "Shotgun", "Pistol"];

export function pool(category: string, slot: Slot) {
  return OVERRIDES[category]?.[slot] ?? BASE[slot];
}

/** 0 = empty slot, otherwise 1-based index into pool(category, slot). */
export interface Build { weapon: Weapon; picks: number[] }

const rand = (n: number) => Math.floor(Math.random() * n);

export function rollBuild(weapon: Weapon, locked: Partial<Record<number, number>> = {}, count = 5): Build {
  const lockedIdx = Object.keys(locked).map(Number).filter((i) => locked[i]! > 0);
  const free = SLOTS.map((_, i) => i).filter((i) => !lockedIdx.includes(i));
  // Fisher-Yates, then take what is still needed to reach `count` attachments
  for (let i = free.length - 1; i > 0; i--) { const j = rand(i + 1); [free[i], free[j]] = [free[j], free[i]]; }
  const chosen = new Set([...lockedIdx, ...free.slice(0, Math.max(0, count - lockedIdx.length))]);
  const picks = SLOTS.map((s, i) => (locked[i] ? locked[i]! : chosen.has(i) ? 1 + rand(pool(weapon.category, s).length) : 0));
  return { weapon, picks };
}

export function rerollSlot(b: Build, i: number): Build {
  const n = pool(b.weapon.category, SLOTS[i]).length;
  const cur = b.picks[i];
  let next = 1 + rand(n);
  if (n > 1) while (next === cur) next = 1 + rand(n);
  return { ...b, picks: b.picks.map((p, k) => (k === i ? next : p)) };
}

const prefix = (name: string) => name.toUpperCase().replace(/\s+/g, "");

/**
 * Gunsmith-style code, e.g. KRM-262-1C2C5E6A9A: weapon name, then one pair per attachment
 * (slot number 1-9 in Gunsmith order, then a letter for the attachment in that slot).
 */
export function encodeBuild(b: Build) {
  const pairs = b.picks.map((p, i) => (p ? `${i + 1}${String.fromCharCode(64 + p)}` : "")).join("");
  return `${prefix(b.weapon.name)}-${pairs}`;
}

export function decodeBuild(code: string, weapons: Weapon[]): Build | null {
  const m = code.trim().toUpperCase().replace(/\s+/g, "").match(/^(.+)-((?:[1-9][A-Z])+)$/);
  if (!m) return null;
  const weapon = weapons.find((w) => prefix(w.name) === m[1]);
  if (!weapon) return null;
  const picks = SLOTS.map(() => 0);
  for (const [, slot, letter] of Array.from(m[2].matchAll(/([1-9])([A-Z])/g))) {
    const i = Number(slot) - 1;
    const n = letter.charCodeAt(0) - 64;
    if (picks[i] || n > pool(weapon.category, SLOTS[i]).length) return null;
    picks[i] = n;
  }
  return { weapon, picks };
}
