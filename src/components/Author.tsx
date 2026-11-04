import type { Author as A } from "@/lib/types";
import { displayName, timeAgo } from "@/lib/utils";

export function Byline({ p, at }: { p?: A | null; at: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
      <span className="truncate">
        {p?.clan_tag && <span className="text-accent">[{p.clan_tag}] </span>}
        <b className="font-semibold text-fg">{displayName(p)}</b>
      </span>
      <span>·</span>
      <time dateTime={at}>{timeAgo(at)}</time>
    </span>
  );
}
