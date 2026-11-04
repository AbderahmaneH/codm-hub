"use client";

import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Chip } from "./ui";
import { VoteButton } from "./VoteButton";
import { Byline } from "./Author";
import type { Post } from "@/lib/types";

export const CATEGORY_TONE: Record<Post["category"], "accent" | "info" | "good" | "heat" | "muted"> = {
  Discussion: "accent", Question: "info", Guide: "good", News: "heat", "Off-topic": "muted",
};

export function PostCard({ p, voted, onVote, actions }: {
  p: Post; voted: boolean; onVote: (voted: boolean, count: number) => void; actions?: React.ReactNode;
}) {
  return (
    <article className="group relative flex min-w-0 gap-3 rounded-md border border-line bg-panel p-4 transition-colors hover:border-accent/40 sm:gap-4 sm:p-5">
      <span aria-hidden className="absolute inset-y-3 left-0 w-0.5 origin-top scale-y-0 bg-accent transition-transform duration-300 group-hover:scale-y-100" />
      <div className="relative z-10 flex shrink-0 flex-col items-center">
        <VoteButton table="post_votes" column="post_id" id={p.id} count={p.vote_count} voted={voted} onChange={onVote} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={CATEGORY_TONE[p.category]}>{p.category}</Chip>
          <Byline p={p.profiles} at={p.created_at} />
        </div>
        <Link href={`/posts/${p.id}`} className="font-display text-xl font-bold uppercase leading-tight tracking-wide [overflow-wrap:anywhere] after:absolute after:inset-0 hover:text-accent">
          {p.title}
        </Link>
        <p className="line-clamp-3 whitespace-pre-line text-sm text-muted [overflow-wrap:anywhere]">{p.body}</p>
        <div className="relative z-10 mt-1 flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted"><MessageSquare className="h-3.5 w-3.5" />{p.comment_count} {p.comment_count === 1 ? "reply" : "replies"}</span>
          <span className="ml-auto">{actions}</span>
        </div>
      </div>
    </article>
  );
}
