"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { TiltCard } from "./TiltCard";
import { Chip, Modal } from "./ui";
import { VoteButton } from "./VoteButton";
import { Byline } from "./Author";
import type { Loadout } from "@/lib/types";
import { publicUrl } from "@/lib/utils";

export function LoadoutCard({ l, voted, onVote, actions }: {
  l: Loadout; voted: boolean; onVote: (voted: boolean, count: number) => void; actions?: React.ReactNode;
}) {
  const [zoom, setZoom] = useState(false);
  const src = publicUrl("screenshots", l.screenshot_path);
  return (
    <TiltCard>
      <button type="button" onClick={() => setZoom(true)} className="relative block aspect-video w-full overflow-hidden bg-bg" aria-label={`View ${l.title} screenshot full size`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Gunsmith screenshot: ${l.weapons?.name ?? "weapon"} ${l.title}`} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-panel to-transparent" />
        <span className="absolute right-2 top-2 rounded bg-bg/70 p-1.5 text-fg opacity-0 transition-opacity group-hover:opacity-100"><Maximize2 className="h-4 w-4" /></span>
        <span className="absolute bottom-2 left-3 font-display text-2xl font-extrabold uppercase drop-shadow">{l.weapons?.name}</span>
      </button>
      <div className="relative flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="accent">{l.weapons?.category}</Chip><Chip>{l.mode}</Chip><Chip>{l.playstyle}</Chip>
        </div>
        <h3 className="font-display text-lg font-bold uppercase leading-tight tracking-wide">{l.title}</h3>
        {l.notes && <p className="line-clamp-3 text-sm text-muted [overflow-wrap:anywhere]">{l.notes}</p>}
        <div className="mt-auto flex items-center gap-2 border-t border-dashed border-line pt-3">
          <VoteButton table="loadout_votes" column="loadout_id" id={l.id} count={l.vote_count} voted={voted} onChange={onVote} />
          <Byline p={l.profiles} at={l.created_at} />
          <span className="ml-auto">{actions}</span>
        </div>
      </div>
      <Modal open={zoom} onClose={() => setZoom(false)} title={`${l.weapons?.name ?? ""} · ${l.title}`} wide>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`Full Gunsmith screenshot for ${l.title}`} className="w-full rounded border border-line" />
        {l.notes && <p className="mt-4 whitespace-pre-wrap text-sm text-muted [overflow-wrap:anywhere]">{l.notes}</p>}
      </Modal>
    </TiltCard>
  );
}
