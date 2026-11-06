import type { Weapon } from "./types";

/**
 * Random build generator.
 *
 * A CODM loadout code is the weapon name plus one pair per attachment: the Gunsmith slot number
 * (1-9) and a letter for the attachment's position in that slot (A = first). Which letters exist
 * differs per weapon, so random letters often make codes the game rejects. To stay valid, the
 * generator prefers knowledge it can trust, in this order:
 *   1. pairs seen in staff-approved in-game codes for that weapon (each one has imported in-game)
 *   2. the option counts staff set per weapon in Dashboard → Gunsmith data
 *      ("slot 1 has 6 options" means 1A-1F are all real; a slot set to 0 doesn't exist)
 *   3. the same counts set for the whole weapon class
 *   4. a cautious guess: only letters A-C, in slots the weapon class normally has
 */

/** Default names for slots 1-9. Admins can rename them in Site content (generator.slot_names). */
export const DEFAULT_SLOT_NAMES = ["Muzzle", "Barrel", "Optic", "Stock", "Perk", "Laser", "Underbarrel", "Ammunition", "Rear grip"];
export const SLOT_COUNT = 9;
export const MAX_ATTACHMENTS = 5;
export const ROLLABLE = ["Assault rifle", "SMG", "Sniper", "Marksman", "LMG", "Shotgun", "Pistol"];

/** Slots a class normally has, used only when there's no data at all (0-based). */
const CLASS_SLOTS: Record<string, number[]> = {
  Pistol: [0, 1, 2, 4, 5, 7, 8],
  Shotgun: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};
const GUESS_LETTERS = 3;

export type SlotLists = string[][];
export interface GunsmithRow { weapon_id: number | null; category: string | null; slots: SlotLists; counts?: number[] | null }

export interface Knowledge {
  /** weapon id → per slot, letters (1-based) seen in approved codes */
  learned: Map<number, Set<number>[]>;
  /** weapon id → how many approved codes taught us something */
  codeCount: Map<number, number>;
  byWeapon: Map<number, SlotLists>;
  byClass: Map<string, SlotLists>;
  /** options per slot (0 = slot doesn't exist), set by staff */
  countsByWeapon: Map<number, number[]>;
  countsByClass: Map<string, number[]>;
}

export const EMPTY_KNOWLEDGE: Knowledge = { learned: new Map(), codeCount: new Map(), byWeapon: new Map(), byClass: new Map(), countsByWeapon: new Map(), countsByClass: new Map() };

/** Code prefix is the gun name in capitals, spaces kept (the game is space sensitive): "MAC 10" -> "MAC 10". */
export const codePrefix = (name: string) => name.trim().toUpperCase().replace(/\s+/g, " ");
/** Loose key for matching, so older codes saved without spaces still load. */
const looseKey = (name: string) => name.toUpperCase().replace(/\s+/g, "");
/**
 * Option 1-26 is A-Z. Guns with more options continue with two-digit numbers: option 27 is "10",
 * 28 is "11" and so on (checked in-game). A pair is a slot digit plus one letter or two digits.
 */
export const MAX_OPTIONS = 116; // "99"
export const optionCode = (n: number) => (n <= 26 ? String.fromCharCode(64 + n) : String(n - 17));
const parseOption = (t: string) => (/^[A-Z]$/.test(t) ? t.charCodeAt(0) - 64 : Number(t) + 17);
/** "A–F", or "A–Z, 10–12" past the alphabet. */
export const optionRange = (n: number) => (n <= 0 ? "—" : n === 1 ? "A" : n <= 26 ? `A–${optionCode(n)}` : n === 27 ? "A–Z, 10" : `A–Z, 10–${optionCode(n)}`);

const PAIR = "[1-9](?:[A-Z]|[1-9][0-9])";
const CODE_RE = new RegExp(`^(.+)-((?:${PAIR})+)$`);

function parsePairs(code: string) {
  const clean = code.trim().toUpperCase().replace(/\s+/g, " ");
  // pairs are the part after the last "-", spaces there don't matter
  const cut = clean.lastIndexOf("-");
  const m = cut < 0 ? null : `${clean.slice(0, cut).trim()}-${clean.slice(cut + 1).replace(/ /g, "")}`.match(CODE_RE);
  if (!m) return null;
  const pairs = Array.from(m[2].matchAll(/([1-9])([A-Z]|[1-9][0-9])/g)).map(([, s, t]) => ({ slot: Number(s) - 1, letter: parseOption(t) }));
  return { prefix: m[1], pairs };
}

export function buildKnowledge(codes: { code: string; weapon_id: number }[], rows: GunsmithRow[]): Knowledge {
  const k: Knowledge = { learned: new Map(), codeCount: new Map(), byWeapon: new Map(), byClass: new Map(), countsByWeapon: new Map(), countsByClass: new Map() };
  for (const c of codes) {
    const parsed = parsePairs(c.code);
    if (!parsed) continue;
    const sets = k.learned.get(c.weapon_id) ?? Array.from({ length: SLOT_COUNT }, () => new Set<number>());
    parsed.pairs.forEach(({ slot, letter }) => sets[slot].add(letter));
    k.learned.set(c.weapon_id, sets);
    k.codeCount.set(c.weapon_id, (k.codeCount.get(c.weapon_id) ?? 0) + 1);
  }
  for (const r of rows) {
    const slots = Array.from({ length: SLOT_COUNT }, (_, i) => (Array.isArray(r.slots[i]) ? r.slots[i].filter((x) => typeof x === "string" && x.trim()) : []));
    if (r.weapon_id) k.byWeapon.set(r.weapon_id, slots);
    else if (r.category) k.byClass.set(r.category, slots);
    if (Array.isArray(r.counts) && r.counts.length === SLOT_COUNT) {
      const counts = r.counts.map((n) => Math.max(0, Math.min(MAX_OPTIONS, Math.floor(Number(n) || 0))));
      if (r.weapon_id) k.countsByWeapon.set(r.weapon_id, counts);
      else if (r.category) k.countsByClass.set(r.category, counts);
    }
  }
  return k;
}

type Source = "code" | "data" | "guess";
interface SlotOptions { letters: number[]; source: Source }

/** Which letters are safe to use for a weapon's slot, and how sure we are. */
export function slotOptions(k: Knowledge, w: Weapon, slot: number): SlotOptions {
  const seen = k.learned.get(w.id)?.[slot];
  if (seen && seen.size) return { letters: [...seen].sort((a, b) => a - b), source: "code" };
  const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  const wc = k.countsByWeapon.get(w.id);
  if (wc) return { letters: range(wc[slot]), source: "data" };
  const data = k.byWeapon.get(w.id)?.[slot];
  if (data && data.length) return { letters: data.map((_, i) => i + 1), source: "data" };
  // If staff filled in this weapon, a slot they left empty means the weapon doesn't have it
  if (k.byWeapon.get(w.id)?.some((s) => s.length)) return { letters: [], source: "guess" };
  const cc = k.countsByClass.get(w.category);
  if (cc) return { letters: range(cc[slot]), source: "guess" };
  const classList = k.byClass.get(w.category)?.[slot];
  const classHas = classList ? classList.length > 0 : (CLASS_SLOTS[w.category] ?? [0, 1, 2, 3, 4, 5, 6, 7, 8]).includes(slot);
  if (!classHas) return { letters: [], source: "guess" };
  const n = Math.min(GUESS_LETTERS, classList?.length || GUESS_LETTERS);
  return { letters: Array.from({ length: n }, (_, i) => i + 1), source: "guess" };
}

export function attachmentName(k: Knowledge, w: Weapon, slot: number, letter: number): string | null {
  return k.byWeapon.get(w.id)?.[slot]?.[letter - 1] ?? null;
}

/** How many slots of this weapon we can fill from approved codes or staff data. */
export function trustedSlots(k: Knowledge, w: Weapon) {
  let n = 0;
  for (let s = 0; s < SLOT_COUNT; s++) if (slotOptions(k, w, s).source !== "guess" && slotOptions(k, w, s).letters.length) n++;
  return n;
}

/** picks[i]: 0 = empty slot, otherwise the 1-based letter for slot i. */
export interface Build { weapon: Weapon; picks: number[] }

const rand = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * Fill up to `count` slots. Trusted slots go first; `strict` uses only trusted ones, so the build
 * may have fewer attachments (CODM allows that) but every pair has been seen working.
 */
export function rollBuild(k: Knowledge, weapon: Weapon, locked: Partial<Record<number, number>> = {}, count = MAX_ATTACHMENTS, strict = false): Build {
  const picks = Array(SLOT_COUNT).fill(0);
  const lockedIdx = Object.keys(locked).map(Number).filter((i) => locked[i]! > 0);
  lockedIdx.forEach((i) => { picks[i] = locked[i]!; });
  const opts = Array.from({ length: SLOT_COUNT }, (_, s) => slotOptions(k, weapon, s));
  const free = Array.from({ length: SLOT_COUNT }, (_, s) => s).filter((s) => !lockedIdx.includes(s) && opts[s].letters.length);
  const trusted = shuffle(free.filter((s) => opts[s].source !== "guess"));
  const guessed = strict ? [] : shuffle(free.filter((s) => opts[s].source === "guess"));
  const need = Math.max(0, Math.min(MAX_ATTACHMENTS, count) - lockedIdx.length);
  for (const s of [...trusted, ...guessed].slice(0, need)) picks[s] = opts[s].letters[rand(opts[s].letters.length)];
  return { weapon, picks };
}

export function rerollSlot(k: Knowledge, b: Build, i: number): Build {
  const { letters } = slotOptions(k, b.weapon, i);
  if (letters.length < 2) return b;
  let next = b.picks[i];
  while (next === b.picks[i]) next = letters[rand(letters.length)];
  return { ...b, picks: b.picks.map((p, j) => (j === i ? next : p)) };
}

/** 0-1 score: share of attachments backed by approved codes (full) or staff data (slightly less). */
export function confidence(k: Knowledge, b: Build) {
  const used = b.picks.map((p, s) => ({ p, s })).filter((x) => x.p);
  if (!used.length) return 0;
  const score = used.reduce((sum, { p, s }) => {
    const o = slotOptions(k, b.weapon, s);
    if (!o.letters.includes(p)) return sum;
    return sum + (o.source === "code" ? 1 : o.source === "data" ? 0.95 : 0.35);
  }, 0);
  return score / used.length;
}

export function pairSource(k: Knowledge, b: Build, s: number): Source {
  const o = slotOptions(k, b.weapon, s);
  return o.letters.includes(b.picks[s]) ? o.source : "guess";
}

/** Gunsmith code, e.g. KRM-262-1C2C5E6A9A. */
export function encodeBuild(b: Build) {
  const pairs = b.picks.map((p, i) => (p ? `${i + 1}${optionCode(p)}` : "")).join("");
  return `${codePrefix(b.weapon.name)}-${pairs}`;
}

/** Reads any well-formed code, including real ones from the game. */
export function decodeBuild(code: string, weapons: Weapon[]): Build | null {
  const parsed = parsePairs(code);
  if (!parsed) return null;
  const weapon = weapons.find((w) => codePrefix(w.name) === parsed.prefix) ?? weapons.find((w) => looseKey(w.name) === looseKey(parsed.prefix));
  if (!weapon) return null;
  const picks = Array(SLOT_COUNT).fill(0);
  for (const { slot, letter } of parsed.pairs) {
    if (picks[slot]) return null;
    picks[slot] = letter;
  }
  return { weapon, picks };
}
