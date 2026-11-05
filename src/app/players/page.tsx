"use client";

import { useLists } from "@/lib/hooks";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Chip, EmptyState, Input, PageHeader, Select, SkeletonGrid } from "@/components/ui";
import { useAuth } from "@/components/AuthProvider";
import { useSite } from "@/components/SiteProvider";
import { SocialLinks } from "@/components/Socials";
import { Stagger, StaggerItem } from "@/components/Reveal";
import type { Profile } from "@/lib/types";

export default function PlayersPage() {
  const site = useSite();
  const { isStaff, loading } = useAuth();
  if (!site.show_players && !isStaff) {
    return <div className="wrap py-16">{!loading && <EmptyState title="Players directory is hidden">The admins haven&apos;t opened the player roster yet.</EmptyState>}</div>;
  }
  return <Roster hidden={!site.show_players} />;
}

function Roster({ hidden }: { hidden: boolean }) {
  const L = useLists();
  const [items, setItems] = useState<Profile[] | null>(null);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  useEffect(() => {
    supabaseBrowser().from("profiles").select("id, username, ign, codm_uid, rank, region, main_mode, main_weapon, clan_tag, bio, role, banned, created_at, tiktok, instagram, youtube, twitch, x_handle, discord").eq("banned", false).limit(1000)
      .then(({ data }: { data: Profile[] | null }) => setItems(data ?? []));
  }, []);
  const list = useMemo(() => (items ?? [])
    .filter((p) => (!region || p.region === region) && (!q || `${p.username} ${p.ign ?? ""} ${p.clan_tag ?? ""}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => L.ranks.indexOf(b.rank ?? "") - L.ranks.indexOf(a.rank ?? "") || a.username.localeCompare(b.username)), [items, q, region, L.ranks]);

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="players" eyebrow="Roster" title="Players">{items ? `${items.length} players in the community.` : "Everyone in the community."} Sorted by rank.</PageHeader>
      {hidden && <p className="rounded-md border border-heat/30 bg-heat/5 px-4 py-3 text-sm text-muted">Only staff can see this page right now. Turn it on for everyone in Dashboard → Site settings.</p>}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-60"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search name or clan tag" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search players" /></div>
        <Select aria-label="Region" className="w-auto" value={region} onChange={(e) => setRegion(e.target.value)} options={L.regions} placeholder="All regions" />
      </div>
      {items === null ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><SkeletonGrid n={8} h="h-40" /></div>
        : list.length === 0 ? <EmptyState title="No players found" />
        : (
          <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {list.slice(0, 200).map((p) => (
              <StaggerItem key={p.id}>
                <div className="panel flex h-full flex-col gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded bg-accent/15 font-display text-xl font-extrabold text-accent">{(p.ign || p.username).slice(0, 1).toUpperCase()}</span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-bold uppercase">{p.clan_tag && <span className="text-accent">[{p.clan_tag}] </span>}{p.ign || p.username}</p>
                      <p className="truncate text-xs text-muted">@{p.username}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.rank && <Chip tone="accent">{p.rank}</Chip>}
                    {p.role !== "user" && <Chip tone="heat">{p.role === "admin" ? "Admin" : "Dev"}</Chip>}
                    {p.region && <Chip>{p.region}</Chip>}
                    {p.main_weapon && <Chip>{p.main_weapon}</Chip>}
                  </div>
                  {p.bio && <p className="line-clamp-2 text-sm text-muted">{p.bio}</p>}
                  <SocialLinks p={p} size="sm" className="mt-auto" />
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        )}
    </div>
  );
}
