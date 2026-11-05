"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Crosshair, Dices, ImageDown, Lock, RefreshCw, ShieldCheck, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button, Input, Select } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { Scramble } from "@/components/Fx";
import { useContent, useSite } from "@/components/SiteProvider";
import { useKnowledge, useWeapons } from "@/lib/hooks";
import {
  DEFAULT_SLOT_NAMES, MAX_ATTACHMENTS, ROLLABLE, SLOT_COUNT, attachmentName, confidence, decodeBuild, encodeBuild, pairSource, rerollSlot, rollBuild, trustedSlots, type Build, type Knowledge,
} from "@/lib/builds";
import { cn } from "@/lib/utils";

type Phase = "idle" | "scan" | "lock" | "done";

/** Short haptic tap on phones that support it. */
export const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not supported */ } };

const letter = (n: number) => String.fromCharCode(64 + n);

export function BuildGenerator() {
  const { weapons } = useWeapons();
  const { knowledge: k, ready } = useKnowledge();
  const content = useContent();
  const site = useSite();
  const reduce = useReducedMotion();
  const savedNames = content.list("generator.slot_names");
  const slotNames = savedNames.length === SLOT_COUNT ? savedNames : DEFAULT_SLOT_NAMES;
  const [f, setF] = useState({ category: "", weapon: "", count: String(MAX_ATTACHMENTS), strict: true });
  const [build, setBuild] = useState<Build | null>(null);
  const [locked, setLocked] = useState<Set<number>>(new Set());
  const [paste, setPaste] = useState("");
  const [spin, setSpin] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [reel, setReel] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };

  const rollable = weapons.filter((w) => ROLLABLE.includes(w.category));
  const proven = rollable.filter((w) => trustedSlots(k, w) >= 3);
  // Nothing proven yet (new site): start with the cautious guesser instead of an empty generator
  const noProven = ready && rollable.length > 0 && proven.length === 0;
  useEffect(() => { if (noProven) setF((x) => ({ ...x, strict: false })); }, [noProven]);

  // open a shared link like /generator?build=AK117-1C2C5E6A9A
  useEffect(() => {
    if (!weapons.length) return;
    const code = new URLSearchParams(window.location.search).get("build");
    if (code) { const b = decodeBuild(code, weapons); if (b) { setBuild(b); setPhase("done"); } }
  }, [weapons]);

  function roll() {
    if (phase === "scan" || phase === "lock") return;
    const base = f.strict ? proven : rollable;
    const cands = base.filter((w) => (f.weapon ? String(w.id) === f.weapon : !f.category || w.category === f.category));
    if (!cands.length) {
      return toast.error(f.strict
        ? "No proven data for these filters yet. Turn off \"Proven attachments only\", or approve more in-game codes for this weapon."
        : "No weapons match those filters.");
    }
    const keep = build && locked.size ? build : null;
    const weapon = keep ? keep.weapon : cands[Math.floor(Math.random() * cands.length)];
    const lockMap = keep ? Object.fromEntries([...locked].map((i) => [i, keep.picks[i]])) : {};
    const next = rollBuild(k, weapon, lockMap, Number(f.count), f.strict);
    timers.current.forEach(clearTimeout); timers.current = [];
    setSpin((s) => s + 1);

    if (reduce || keep) { setBuild(next); setPhase("done"); return; }

    // 1. reel through weapon names, slowing down like a slot machine
    setPhase("scan"); setBuild(null);
    const names = cands.length > 1 ? cands.map((w) => w.name) : rollable.map((w) => w.name);
    let t = 0;
    for (let i = 0; i < 16; i++) {
      t += 45 + i * i * 1.6;
      later(() => { setReel(names[Math.floor(Math.random() * names.length)]); buzz(4); }, t);
    }
    // 2. lock on target, 3. attachments slam in and the code decrypts
    later(() => { setBuild(next); setPhase("lock"); buzz([25, 30, 40]); }, t + 120);
    later(() => setPhase("done"), t + 520);
    next.picks.filter(Boolean).forEach((_, i) => later(() => buzz(10), t + 600 + i * 130));
  }

  function load() {
    const b = decodeBuild(paste, weapons);
    if (!b) return toast.error("That isn't a valid code. It should look like KRM-262-1C2C5E6A9A, with a weapon from our list.");
    setBuild(b); setLocked(new Set()); setPaste(""); setPhase("done"); setSpin((s) => s + 1);
  }

  const toggleLock = (i: number) => setLocked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const code = build ? encodeBuild(build) : "";
  const link = typeof window !== "undefined" && code ? `${window.location.origin}/generator?build=${code}` : "";
  const weaponOpts = (f.strict ? proven : rollable).filter((w) => !f.category || w.category === f.category).map((w) => ({ value: String(w.id), label: w.name }));
  const busy = phase === "scan" || phase === "lock";
  const slots = build ? build.picks.map((pick, i) => ({ i, pick })).filter((x) => x.pick > 0) : [];
  const conf = build ? confidence(k, build) : 0;

  return (
    <section className="bracket relative overflow-hidden border border-line bg-panel">
      <div className="grid-bg absolute inset-0 opacity-40" />
      <div className="relative grid gap-6 p-4 sm:gap-8 sm:p-8 lg:grid-cols-[280px_1fr]">
        <div className="flex flex-col gap-3">
          <span className="label">Build options</span>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            <Select aria-label="Weapon class" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, weapon: "" })} options={ROLLABLE} placeholder="Any class" />
            <Select aria-label="Weapon" value={f.weapon} onChange={(e) => setF({ ...f, weapon: e.target.value })} options={weaponOpts} placeholder="Random weapon" />
          </div>
          <Select aria-label="Attachments" value={f.count} onChange={(e) => setF({ ...f, count: e.target.value })}
            options={["3", "4", "5"].map((n) => ({ value: n, label: `Up to ${n} attachments` }))} />
          <label className="flex cursor-pointer items-start gap-3 rounded border border-line bg-bg/70 p-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--accent))]" checked={f.strict} onChange={(e) => setF({ ...f, strict: e.target.checked, weapon: "" })} />
            <span className="text-sm"><span className="font-semibold">Proven attachments only</span>
              <span className="block text-xs text-muted">{ready ? `Uses only attachments seen in tested codes or staff data. ${proven.length} weapon${proven.length === 1 ? "" : "s"} ready.` : "Loading data…"}</span></span>
          </label>
          <Button size="lg" onClick={roll} disabled={!rollable.length || busy || !ready} className="mt-1 h-14 text-lg">
            <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { repeat: Infinity, duration: 0.45, ease: "linear" } : {}}><Dices className="h-5 w-5" /></motion.span>
            {busy ? "Generating" : build ? (locked.size ? "Reroll unlocked" : "Generate again") : "Generate a build"}
          </Button>
          <div className="mt-3 flex flex-col gap-2 border-t border-dashed border-line pt-4">
            <span className="label">Have a code?</span>
            <div className="flex gap-2">
              <Input aria-label="Build code" className="min-w-0 font-mono uppercase" placeholder="AK117-1C2C5E6A9A" value={paste} onChange={(e) => setPaste(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} />
              <Button variant="outline" onClick={load} disabled={!paste.trim()}>Load</Button>
            </div>
          </div>
        </div>

        <div key={phase === "lock" ? `lock-${spin}` : "panel"} className={cn("scanlines relative flex min-h-[320px] min-w-0 flex-col gap-5 overflow-hidden rounded-md border bg-bg/85 p-4 sm:p-6", phase === "lock" ? "animate-shake border-accent" : "border-line")}>
          {phase === "lock" && <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-accent" initial={{ opacity: 0.45 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}

          {phase === "idle" && !build && (
            <div className="m-auto flex flex-col items-center gap-3 text-center">
              <Reticle />
              <p className="font-display text-2xl font-bold uppercase tracking-wide">Ready</p>
              <p className="max-w-sm text-sm text-muted">Hit generate for a random weapon and attachments, plus a Gunsmith code to import or share.</p>
            </div>
          )}

          {phase === "scan" && (
            <div className="m-auto flex w-full flex-col items-center gap-4 text-center">
              <Reticle spinning />
              <p className="font-mono text-xs uppercase tracking-[.3em] text-accent">Acquiring target</p>
              <div className="relative h-12 w-full overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p key={reel} initial={{ y: 36, opacity: 0, filter: "blur(3px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }} exit={{ y: -36, opacity: 0 }} transition={{ duration: 0.07 }}
                    className="absolute inset-x-0 font-display text-4xl font-extrabold uppercase text-muted">{reel}</motion.p>
                </AnimatePresence>
              </div>
            </div>
          )}

          {build && phase !== "scan" && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="label">{build.weapon.category}</p>
                  <motion.p key={`w-${spin}`} initial={{ scale: 1.25, opacity: 0, letterSpacing: "0.2em" }} animate={{ scale: 1, opacity: 1, letterSpacing: "0em" }} transition={{ type: "spring", stiffness: 420, damping: 22 }}
                    className="glow-text origin-left truncate font-display text-4xl font-extrabold uppercase sm:text-5xl">{build.weapon.name}</motion.p>
                </div>
                <motion.span key={`stamp-${spin}`} initial={{ scale: 2.2, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18, delay: 0.05 }}
                  className="rounded-sm border-2 border-heat px-2 py-0.5 font-display text-sm font-extrabold uppercase tracking-[.2em] text-heat">Target locked</motion.span>
              </div>

              {phase === "done" && <ConfidenceMeter value={conf} spin={spin} />}

              {phase === "done" && (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {slots.map(({ i, pick }, n) => {
                    const src = pairSource(k, build, i);
                    const name = attachmentName(k, build.weapon, i, pick);
                    return (
                      <motion.li key={`${spin}-${i}-${pick}`} initial={{ opacity: 0, x: -30, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }}
                        transition={{ type: "spring", stiffness: 520, damping: 28, delay: n * 0.13 }}
                        className={cn("relative flex min-w-0 items-center gap-2 overflow-hidden rounded border px-3 py-2.5", locked.has(i) ? "border-accent/60 bg-accent/5" : "border-line bg-panel")}>
                        <motion.span aria-hidden className="absolute inset-y-0 left-0 w-full bg-accent/25" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} style={{ originX: 1 }} transition={{ duration: 0.35, delay: n * 0.13 }} />
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-panel2 font-mono text-xs text-accent">{i + 1}{letter(pick)}</span>
                        <div className="min-w-0 flex-1">
                          <p className="label flex items-center gap-1">{slotNames[i] ?? `Slot ${i + 1}`}
                            {src !== "guess" && <Check className="h-3 w-3 text-good" aria-label={src === "code" ? "Seen in a tested code" : "From staff Gunsmith data"} />}</p>
                          <p className="truncate font-semibold">{name ?? `Option ${letter(pick)}`}</p>
                        </div>
                        <button onClick={() => { setBuild(rerollSlot(k, build, i)); buzz(8); }} className="grid h-9 w-9 place-items-center rounded text-muted hover:bg-panel2 hover:text-fg" aria-label={`Reroll ${slotNames[i]}`} title="Reroll this slot"><RefreshCw className="h-4 w-4" /></button>
                        <button onClick={() => toggleLock(i)} className={cn("grid h-9 w-9 place-items-center rounded hover:bg-panel2", locked.has(i) ? "text-accent" : "text-muted hover:text-fg")} aria-label={`${locked.has(i) ? "Unlock" : "Lock"} ${slotNames[i]}`} title="Keep this slot on the next roll">
                          {locked.has(i) ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                        </button>
                      </motion.li>
                    );
                  })}
                </ul>
              )}

              {phase === "done" && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: slots.length * 0.13 }} className="flex flex-col items-center gap-3 border-t border-dashed border-line pt-4">
                  <span className="label">Loadout code</span>
                  <div className="w-full max-w-md rounded border border-accent/60 px-3 py-3 text-center shadow-[0_0_40px_-12px_rgba(255,178,28,.6)]">
                    <Scramble key={`${spin}-${code}`} text={code} duration={900} className="block select-all break-all font-mono text-xl tracking-[.08em] text-accent sm:text-2xl" />
                  </div>
                  <div className="flex w-full flex-wrap justify-center gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
                    <CopyButton text={code} label="Copy code" />
                    <CopyButton text={link} label="Copy link" />
                    <Button variant="outline" onClick={() => shareCard(build, k, slotNames, code, site.name)}><ImageDown className="h-4 w-4" />Image</Button>
                  </div>
                  <p className="max-w-md text-center text-xs text-muted">
                    In CODM: Gunsmith → Import → paste. Green ticks are attachments seen in tested codes or entered by staff. If the import fails, tell staff and try another roll.
                  </p>
                </motion.div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function ConfidenceMeter({ value, spin }: { value: number; spin: number }) {
  const label = value >= 0.95 ? "High" : value >= 0.7 ? "Good" : value >= 0.5 ? "Fair" : "Low";
  const tone = value >= 0.7 ? "bg-good" : value >= 0.5 ? "bg-accent" : "bg-heat";
  return (
    <div className="flex items-center gap-3">
      <ShieldCheck className={cn("h-5 w-5 shrink-0", value >= 0.7 ? "text-good" : value >= 0.5 ? "text-accent" : "text-heat")} />
      <div className="flex-1">
        <div className="flex justify-between font-mono text-[11px] uppercase tracking-[.12em] text-muted"><span>Import confidence</span><span>{label}</span></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel2">
          <motion.div key={spin} className={cn("h-full rounded-full", tone)} initial={{ width: 0 }} animate={{ width: `${Math.round(value * 100)}%` }} transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }} />
        </div>
      </div>
    </div>
  );
}

/** Draws a 1080x1350 build card (Instagram/TikTok friendly) and shares or downloads it. */
async function shareCard(b: Build, k: Knowledge, slotNames: string[], code: string, siteName: string) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  await document.fonts?.ready;
  const css = getComputedStyle(document.documentElement);
  const font = (v: string) => css.getPropertyValue(v).trim() || "sans-serif";
  const display = font("--font-display"), mono = font("--font-mono"), body = font("--font-body");

  g.fillStyle = "#0b0e0a"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(44,52,37,.55)"; g.lineWidth = 1;
  for (let x = 0; x <= W; x += 54) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y <= H; y += 54) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = "#ffb21c"; g.lineWidth = 6;
  g.beginPath(); g.moveTo(40, 110); g.lineTo(40, 40); g.lineTo(110, 40); g.stroke();
  g.beginPath(); g.moveTo(W - 40, H - 110); g.lineTo(W - 40, H - 40); g.lineTo(W - 110, H - 40); g.stroke();

  g.fillStyle = "#ffb21c"; g.font = `500 30px ${mono}`; g.fillText(b.weapon.category.toUpperCase(), 90, 150);
  g.fillStyle = "#e9ecdd"; g.font = `800 120px ${display}`; g.fillText(b.weapon.name.toUpperCase(), 84, 270, W - 170);

  let y = 360;
  b.picks.forEach((p, i) => {
    if (!p) return;
    g.fillStyle = "#13170f"; g.fillRect(90, y, W - 180, 116);
    g.strokeStyle = "#2c3425"; g.lineWidth = 2; g.strokeRect(90, y, W - 180, 116);
    g.fillStyle = "#ffb21c"; g.font = `500 34px ${mono}`; g.fillText(`${i + 1}${letter(p)}`, 120, y + 72);
    g.fillStyle = "#929b83"; g.font = `500 24px ${mono}`; g.fillText((slotNames[i] ?? `Slot ${i + 1}`).toUpperCase(), 230, y + 46);
    g.fillStyle = "#e9ecdd"; g.font = `600 38px ${body}`; g.fillText(attachmentName(k, b.weapon, i, p) ?? `Option ${letter(p)}`, 230, y + 92, W - 360);
    y += 134;
  });

  g.fillStyle = "#929b83"; g.font = `500 26px ${mono}`; g.fillText("LOADOUT CODE", 90, H - 220);
  g.fillStyle = "#ffb21c"; g.font = `500 64px ${mono}`; g.fillText(code, 90, H - 145, W - 180);
  g.fillStyle = "#e9ecdd"; g.font = `700 34px ${display}`; g.fillText(siteName.toUpperCase(), 90, H - 80);

  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) return toast.error("Couldn't create the image.");
  const file = new File([blob], `${code}.png`, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: `${b.weapon.name} loadout`, text: code }); return; }
  } catch { /* cancelled: fall back to download */ }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function Reticle({ spinning }: { spinning?: boolean }) {
  return (
    <div className="relative h-24 w-24">
      <motion.svg viewBox="0 0 96 96" className="absolute inset-0" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: spinning ? 1 : 8, ease: "linear" }} aria-hidden>
        <circle cx="48" cy="48" r="40" fill="none" stroke="rgb(var(--accent) / .35)" strokeWidth="2" strokeDasharray="10 8" />
      </motion.svg>
      <motion.div className="absolute inset-0 grid place-items-center" animate={spinning ? { scale: [1, 0.82, 1] } : { scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: spinning ? 0.4 : 2.4 }}>
        <Crosshair className="h-12 w-12 text-accent" strokeWidth={1.5} />
      </motion.div>
      <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-heat" />
    </div>
  );
}
