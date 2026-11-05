"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { EmptyState, PageHeader, SkeletonGrid } from "@/components/ui";
import { PollCard } from "@/components/PollCard";
import { Stagger, StaggerItem } from "@/components/Reveal";
import type { Poll } from "@/lib/types";

export default function PollsPage() {
  const [items, setItems] = useState<Poll[] | null>(null);
  useEffect(() => {
    supabaseBrowser().from("polls").select("*, poll_votes(*)").order("active", { ascending: false }).order("created_at", { ascending: false }).limit(50)
      .then(({ data }: { data: Poll[] | null }) => setItems(data ?? []));
  }, []);
  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="polls" eyebrow="Have your say" title="Polls">One vote per person. You can change your vote while a poll is open.</PageHeader>
      {items === null ? <div className="grid gap-4 md:grid-cols-2"><SkeletonGrid n={4} h="h-64" /></div>
        : items.length === 0 ? <EmptyState title="No polls yet">Polls will appear here.</EmptyState>
        : <Stagger className="grid gap-4 md:grid-cols-2">{items.map((p) => <StaggerItem key={p.id}><PollCard poll={p} /></StaggerItem>)}</Stagger>}
    </div>
  );
}
