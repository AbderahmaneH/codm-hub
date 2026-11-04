"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "./AuthProvider";
import { cn, friendlyError } from "@/lib/utils";

/** Optimistic upvote. `table` is the votes table, `column` the foreign key. */
export function VoteButton({ table, column, id, count, voted, onChange }: {
  table: "loadout_votes" | "clip_votes" | "post_votes"; column: "loadout_id" | "clip_id" | "post_id"; id: string; count: number; voted: boolean;
  onChange: (voted: boolean, count: number) => void;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!user) { toast("Log in to vote."); router.push("/login"); return; }
    if (busy) return;
    setBusy(true);
    const next = !voted;
    onChange(next, count + (next ? 1 : -1));
    const sb = supabaseBrowser();
    const { error } = next
      ? await sb.from(table).insert({ [column]: id, user_id: user.id })
      : await sb.from(table).delete().eq(column, id).eq("user_id", user.id);
    if (error) { onChange(voted, count); toast.error(friendlyError(error)); }
    setBusy(false);
  }

  return (
    <motion.button whileTap={{ scale: 0.9 }} onClick={toggle} aria-pressed={voted} aria-label={voted ? "Remove upvote" : "Upvote"}
      className={cn("inline-flex h-8 items-center gap-1 rounded border px-2.5 font-mono text-sm tabular transition-colors",
        voted ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:border-accent/50 hover:text-fg")}>
      <ChevronUp className="h-4 w-4" />
      <motion.span key={count} initial={{ y: voted ? 8 : -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{count}</motion.span>
    </motion.button>
  );
}
