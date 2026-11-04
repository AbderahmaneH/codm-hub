"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "./AuthProvider";
import { Chip } from "./ui";
import type { Poll } from "@/lib/types";
import { cn, friendlyError } from "@/lib/utils";

export function PollCard({ poll, onVoted }: { poll: Poll; onVoted?: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const [votes, setVotes] = useState(poll.poll_votes ?? []);
  const total = votes.length;
  const mine = user ? votes.find((v) => v.user_id === user.id) : undefined;

  async function vote(i: number) {
    if (!user) { toast("Log in to vote."); router.push("/login"); return; }
    if (!poll.active) return;
    const prev = votes;
    setVotes([...votes.filter((v) => v.user_id !== user.id), { poll_id: poll.id, user_id: user.id, option_index: i }]);
    const { error } = await supabaseBrowser().from("poll_votes").upsert({ poll_id: poll.id, user_id: user.id, option_index: i }, { onConflict: "poll_id,user_id" });
    if (error) { setVotes(prev); toast.error(friendlyError(error)); } else onVoted?.();
  }

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-xl font-bold uppercase leading-tight tracking-wide">{poll.question}</h3>
        {!poll.active && <Chip>Closed</Chip>}
      </div>
      <div className="flex flex-col gap-2">
        {poll.options.map((o, i) => {
          const n = votes.filter((v) => v.option_index === i).length;
          const pct = total ? Math.round((n / total) * 100) : 0;
          const isMine = mine?.option_index === i;
          return (
            <button key={i} onClick={() => vote(i)} disabled={!poll.active}
              className={cn("relative flex items-center justify-between gap-3 overflow-hidden rounded border px-3 py-2.5 text-left transition-colors disabled:cursor-default",
                isMine ? "border-accent" : "border-line hover:border-accent/50")}>
              <motion.span className="absolute inset-y-0 left-0 bg-accent/15" initial={false} animate={{ width: `${mine || !poll.active ? pct : 0}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
              <span className="relative flex items-center gap-2 font-semibold">{isMine && <Check className="h-4 w-4 text-accent" />}{o}</span>
              <span className="relative font-mono text-sm tabular text-muted">{mine || !poll.active ? `${pct}%` : ""}</span>
            </button>
          );
        })}
      </div>
      <p className="font-mono text-xs text-muted">{total} vote{total === 1 ? "" : "s"}{poll.active && (mine ? " · tap another option to change your vote" : " · results show after you vote")}</p>
    </div>
  );
}
