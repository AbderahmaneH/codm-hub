"use client";

import { Play, Star } from "lucide-react";
import { TiltCard } from "./TiltCard";
import { Chip } from "./ui";
import { VoteButton } from "./VoteButton";
import { Byline } from "./Author";
import type { Clip } from "@/lib/types";
import { publicUrl, safeHttpUrl } from "@/lib/utils";

export function ClipCard({ c, voted, onVote, star, actions }: { c: Clip; voted: boolean; onVote: (v: boolean, n: number) => void; star?: boolean; actions?: React.ReactNode }) {
  const link = safeHttpUrl(c.url);
  let host = "";
  try { if (link) host = new URL(link).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
  return (
    <TiltCard className={star ? "border-accent/50" : ""}>
      {c.video_path ? (
        <video src={publicUrl("clips", c.video_path)} controls preload="metadata" playsInline className="aspect-video w-full bg-black" />
      ) : (
        <a href={link ?? "#"} target="_blank" rel="noopener noreferrer" className="relative grid aspect-video w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(255,106,61,.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(255,178,28,.12),transparent_50%)] bg-bg">
          <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-accent bg-bg/60 text-accent transition-transform group-hover:scale-110"><Play className="ml-1 h-7 w-7" /></span>
          <span className="absolute bottom-2 left-3 font-mono text-xs text-muted">Watch on {host}</span>
        </a>
      )}
      <div className="relative flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {star && <Chip tone="heat"><Star className="h-3 w-3" />Clip of the week</Chip>}
          <Chip>{c.mode}</Chip>{c.weapon && <Chip>{c.weapon}</Chip>}
        </div>
        <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide [overflow-wrap:anywhere]">{c.title}</h3>
        <div className="mt-auto flex items-center gap-2 border-t border-dashed border-line pt-3">
          <VoteButton table="clip_votes" column="clip_id" id={c.id} count={c.vote_count} voted={voted} onChange={onVote} />
          <Byline p={c.profiles} at={c.created_at} />
          <span className="ml-auto">{actions}</span>
        </div>
      </div>
    </TiltCard>
  );
}
