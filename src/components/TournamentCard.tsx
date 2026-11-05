"use client";

import { useState } from "react";
import { CalendarClock, Radio, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "./AuthProvider";
import { Button, Chip, ConfirmButton, Input } from "./ui";
import { TikTokIcon } from "./Socials";
import { Countdown } from "./Live";
import type { Tournament } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

/** Embeds the host. Named FK because tournaments also link to profiles through created_by. */
export const TOURNAMENT_SELECT = "*, tournament_entries(*), host:profiles!tournaments_host_id_fkey(username, ign, clan_tag, tiktok, staff_title)";

export function tournamentState(t: Tournament) {
  const n = t.tournament_entries?.length ?? 0;
  if (t.status === "finished") return { label: "Finished", tone: "info" as const };
  if (t.status === "closed") return { label: "Registration closed", tone: "muted" as const };
  if (t.starts_at && new Date(t.starts_at) <= new Date()) return { label: "In progress", tone: "heat" as const };
  if (n >= t.slots) return { label: "Full", tone: "bad" as const };
  return { label: "Open", tone: "good" as const };
}

export function TournamentCard({ t, compact, onChange }: { t: Tournament; compact?: boolean; onChange?: () => void }) {
  const { user, profile } = useAuth();
  const [team, setTeam] = useState("");
  const [busy, setBusy] = useState(false);
  const entries = t.tournament_entries ?? [];
  const mine = user ? entries.find((e) => e.user_id === user.id) : undefined;
  const st = tournamentState(t);
  const pct = Math.min(100, Math.round((entries.length / t.slots) * 100));

  async function register(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("tournament_entries").insert({ tournament_id: t.id, team_name: team.trim(), user_id: user.id });
    setBusy(false);
    if (error) toast.error(friendlyError(error)); else { toast.success("Team registered. Good luck!"); setTeam(""); onChange?.(); }
  }
  async function withdraw() {
    if (!mine) return;
    const { error } = await supabaseBrowser().from("tournament_entries").delete().eq("id", mine.id);
    if (error) toast.error(friendlyError(error)); else { toast.success("Registration withdrawn."); onChange?.(); }
  }

  return (
    <article className={compact ? "panel flex flex-col gap-4 p-5" : "panel bracket flex flex-col gap-5 p-6"}>
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={st.tone}>{st.label}</Chip>{t.mode && <Chip>{t.mode}</Chip>}
      </div>
      <h3 className={`h-display ${compact ? "text-2xl" : "text-3xl"}`}>{t.name}</h3>
      {t.host && <HostBadge t={t} />}
      {t.starts_at && t.status !== "finished" && <Countdown to={t.starts_at} className="flex flex-wrap items-center" />}
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-accent" /><dd>{t.starts_at ? new Date(t.starts_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Date TBA"}</dd></div>
        <div className="flex items-center gap-2"><Users className="h-4 w-4 text-accent" /><dd className="tabular">{entries.length}/{t.slots} teams</dd></div>
        {t.prize && <div className="flex items-center gap-2"><Trophy className="h-4 w-4 text-accent" /><dd>{t.prize}</dd></div>}
      </dl>
      <div className="h-1.5 overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
      {t.winner && <p className="rounded border border-accent/40 bg-accent/10 px-3 py-2 font-display text-lg font-bold uppercase tracking-wide text-accent"><Trophy className="mr-2 inline h-5 w-5" />Winner: {t.winner}</p>}
      {!compact && t.rules && <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">{t.rules}</p>}
      {!compact && entries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">{entries.map((e) => <Chip key={e.id} tone={e.user_id === user?.id ? "accent" : "muted"}>{e.team_name}</Chip>)}</div>
      )}
      {!compact && st.label === "Open" && user && !profile?.banned && (
        mine ? (
          <div className="flex flex-wrap items-center gap-3"><Chip tone="good">Registered as {mine.team_name}</Chip><ConfirmButton onConfirm={withdraw}>Withdraw</ConfirmButton></div>
        ) : (
          <form onSubmit={register} className="flex flex-wrap gap-2">
            <Input value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Your team name" required minLength={2} maxLength={30} className="min-w-0 flex-1 basis-48" aria-label="Team name" />
            <Button type="submit" loading={busy}>Register team</Button>
          </form>
        )
      )}
      {!compact && st.label === "Open" && !user && <p className="text-sm text-muted">Log in to register your team.</p>}
    </article>
  );
}

function HostBadge({ t }: { t: Tournament }) {
  const h = t.host!;
  const name = h.ign || h.username;
  const live = t.live_on_tiktok && !!h.tiktok;
  const onNow = live && t.status !== "finished" && !!t.starts_at && new Date(t.starts_at) <= new Date() && Date.now() - new Date(t.starts_at).getTime() < 6 * 3600e3;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded border border-line bg-bg/60 px-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded bg-accent/15 font-display text-lg font-extrabold text-accent">{name.slice(0, 1).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="label">{live ? "Hosted live on TikTok by" : "Hosted by"}</p>
        <p className="truncate font-semibold">{h.clan_tag && <span className="text-accent">[{h.clan_tag}] </span>}{name}{h.staff_title && <span className="font-normal text-muted"> · {h.staff_title}</span>}</p>
      </div>
      {live && (
        <a href={`https://www.tiktok.com/@${encodeURIComponent(h.tiktok!)}/live`} target="_blank" rel="noopener noreferrer"
          className={`inline-flex h-9 items-center gap-2 rounded px-3 font-display text-sm font-bold uppercase tracking-[.1em] ${onNow ? "bg-bad text-white" : "border border-line text-fg hover:border-accent/60 hover:text-accent"}`}>
          {onNow ? <><Radio className="h-4 w-4 animate-pulseDot" />Watch live</> : <><TikTokIcon className="h-4 w-4" />@{h.tiktok}</>}
        </a>
      )}
    </div>
  );
}
