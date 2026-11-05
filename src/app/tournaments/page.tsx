"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { TOURNAMENT_SELECT, TournamentCard } from "@/components/TournamentCard";
import { LoginPrompt } from "@/components/LoginPrompt";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { useAuth } from "@/components/AuthProvider";
import type { Tournament } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

export default function TournamentsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Tournament[] | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().from("tournaments").select(TOURNAMENT_SELECT).order("starts_at", { ascending: true, nullsFirst: false }).limit(50);
    if (error) toast.error(friendlyError(error));
    const order = { open: 0, closed: 1, finished: 2 } as const;
    setItems(((data as Tournament[]) ?? []).sort((a, b) => order[a.status] - order[b.status]));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="tournaments" eyebrow="Compete" title="Tournaments">Community tournaments and scrim nights. Register your team before sign-ups close.</PageHeader>
      {!user && <LoginPrompt action="register your team" />}
      {items === null ? <div className="flex flex-col gap-4"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
        : items.length === 0 ? <EmptyState title="No tournaments yet">Community tournaments will be announced here.</EmptyState>
        : <Stagger className="flex flex-col gap-5">{items.map((t) => <StaggerItem key={t.id}><TournamentCard t={t} onChange={load} /></StaggerItem>)}</Stagger>}
    </div>
  );
}
