"use client";

import { useState } from "react";
import { Clock, ExternalLink, Play, Star } from "lucide-react";
import { TiltCard } from "./TiltCard";
import { Chip } from "./ui";
import { VoteButton } from "./VoteButton";
import { Byline } from "./Author";
import { TikTokIcon } from "./Socials";
import type { Clip } from "@/lib/types";

/**
 * Accepts full TikTok video links (playable on the site) and short vm./vt. share links
 * (opened on TikTok). Must match the clips_tiktok_only check in schema.sql.
 */
export function parseTikTok(raw: string | null | undefined): { url: string; id: string | null; handle: string | null } | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const full = u.hostname.match(/^(www\.|m\.)?tiktok\.com$/) && u.pathname.match(/^\/@([A-Za-z0-9._]{2,24})\/video\/(\d{6,25})/);
  if (full) return { url: `https://www.tiktok.com/@${full[1]}/video/${full[2]}`, id: full[2], handle: full[1] };
  const short = u.hostname.match(/^(vm|vt)\.tiktok\.com$/) && u.pathname.match(/^\/([A-Za-z0-9]{5,20})\/?$/);
  if (short) return { url: `https://${u.hostname}/${short[1]}/`, id: null, handle: null };
  return null;
}

function daysLeft(c: Clip) {
  const end = c.expires_at ? new Date(c.expires_at).getTime() : new Date(c.created_at).getTime() + 7 * 864e5;
  const d = Math.ceil((end - Date.now()) / 864e5);
  return d <= 1 ? "Last day" : `${d} days left`;
}

export function ClipCard({ c, voted, onVote, star, actions }: { c: Clip; voted: boolean; onVote: (v: boolean, n: number) => void; star?: boolean; actions?: React.ReactNode }) {
  const t = parseTikTok(c.url);
  const [playing, setPlaying] = useState(false);
  return (
    <TiltCard className={star ? "border-accent/50" : ""}>
      <div className="relative aspect-[9/12] w-full overflow-hidden bg-black sm:aspect-[9/14]">
        {playing && t?.id ? (
          // TikTok's official embed player; loads only after a tap so the page stays fast
          <iframe src={`https://www.tiktok.com/player/v1/${t.id}?autoplay=1&rel=0&music_info=1&description=1`} title={c.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0" />
        ) : (
          <button type="button" onClick={() => (t?.id ? setPlaying(true) : t && window.open(t.url, "_blank", "noopener,noreferrer"))}
            className="group/play absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(255,106,61,.22),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(255,178,28,.15),transparent_50%)] bg-bg"
            aria-label={t?.id ? `Play ${c.title}` : `Watch ${c.title} on TikTok`}>
            <span className="grid h-20 w-20 place-items-center rounded-full border-2 border-accent bg-bg/60 text-accent shadow-[0_0_40px_-8px_rgba(255,178,28,.7)] transition-transform group-hover/play:scale-110">
              {t?.id ? <Play className="ml-1 h-9 w-9" /> : <ExternalLink className="h-8 w-8" />}
            </span>
            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 font-mono text-xs text-muted">
              <TikTokIcon className="h-4 w-4" />{t?.handle ? `@${t.handle}` : "Watch on TikTok"}
            </span>
          </button>
        )}
      </div>
      <div className="relative flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {star && <Chip tone="heat"><Star className="h-3 w-3" />Clip of the week</Chip>}
          <Chip>{c.mode}</Chip>{c.weapon && <Chip>{c.weapon}</Chip>}
          <Chip><Clock className="h-3 w-3" />{daysLeft(c)}</Chip>
        </div>
        <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide [overflow-wrap:anywhere]">{c.title}</h3>
        <div className="mt-auto flex items-center gap-2 border-t border-dashed border-line pt-3">
          <VoteButton table="clip_votes" column="clip_id" id={c.id} count={c.vote_count} voted={voted} onChange={onVote} />
          <Byline p={c.profiles} at={c.created_at} />
          {t && <a href={t.url} target="_blank" rel="noopener noreferrer" className="ml-auto text-muted hover:text-accent" aria-label="Open on TikTok"><TikTokIcon className="h-4 w-4" /></a>}
          <span className={t ? "" : "ml-auto"}>{actions}</span>
        </div>
      </div>
    </TiltCard>
  );
}
