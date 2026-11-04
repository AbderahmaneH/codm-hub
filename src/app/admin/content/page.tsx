"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader, Tabs } from "@/components/admin/AdminShell";
import { Chip, ConfirmButton, EmptyState, Input, Skeleton } from "@/components/ui";
import type { Clan, Clip, DmzPost, LfgPost, Loadout, Post } from "@/lib/types";
import { author, friendlyError, publicUrl, removeMedia, safeHttpUrl, timeAgo } from "@/lib/utils";

type Tab = "loadouts" | "posts" | "clips" | "clans" | "lfg_posts" | "dmz_posts";
type AnyRow = (Loadout | Post | Clip | Clan | LfgPost | DmzPost) & { profiles?: { username: string } | null };

const SELECT: Record<Tab, string> = {
  loadouts: `*, weapons(name, category), ${author("loadouts")}`,
  posts: `*, ${author("posts")}`,
  clips: `*, ${author("clips")}`,
  clans: `*, ${author("clans")}`,
  lfg_posts: `*, ${author("lfg_posts")}`,
  dmz_posts: `*, ${author("dmz_posts")}`,
};

export default function AdminContent() {
  const [tab, setTab] = useState<Tab>("loadouts");
  const [rows, setRows] = useState<AnyRow[] | null>(null);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setRows(null);
    const { data, error } = await supabaseBrowser().from(tab).select(SELECT[tab]).order("created_at", { ascending: false }).limit(500);
    if (error) toast.error(friendlyError(error));
    setRows((data as unknown as AnyRow[]) ?? []);
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  async function remove(r: AnyRow) {
    const { error } = await supabaseBrowser().from(tab).delete().eq("id", r.id);
    if (error) return toast.error(friendlyError(error));
    if (tab === "loadouts" || tab === "dmz_posts") await removeMedia("screenshots", (r as Loadout | DmzPost).screenshot_path);
    if (tab === "clips") await removeMedia("clips", (r as Clip).video_path);
    setRows((p) => (p ?? []).filter((x) => x.id !== r.id));
    toast.success("Deleted.");
  }

  const text = (r: AnyRow) => {
    if (tab === "loadouts") { const l = r as Loadout; return `${l.weapons?.name} ${l.title} ${l.notes ?? ""}`; }
    if (tab === "posts") { const x = r as Post; return `${x.category} ${x.title} ${x.body}`; }
    if (tab === "clips") { const c = r as Clip; return `${c.title} ${c.weapon ?? ""}`; }
    if (tab === "clans") { const c = r as Clan; return `${c.name} ${c.tag ?? ""} ${c.about ?? ""}`; }
    if (tab === "dmz_posts") { const d = r as DmzPost; return `${d.kind} ${d.title} ${d.offering ?? ""} ${d.wanted ?? ""} ${d.details ?? ""}`; }
    const p = r as LfgPost; return `${p.mode} ${p.note ?? ""} ${p.contact}`;
  };
  const list = (rows ?? []).filter((r) => !q || `${text(r)} ${r.profiles?.username ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <AdminHeader title="Community posts">Review and remove anything that breaks your rules. Deleting a post also deletes its uploaded file.</AdminHeader>
      <Tabs value={tab} onChange={(t) => { setTab(t); setQ(""); }} tabs={[
        { value: "loadouts", label: "Loadouts" }, { value: "posts", label: "Posts" }, { value: "clips", label: "Clips" }, { value: "clans", label: "Clans" }, { value: "lfg_posts", label: "LFG" },
      ]} />
      <div className="relative mb-4 max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search posts or usernames" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
      {rows === null ? <Skeleton className="h-96" /> : list.length === 0 ? <EmptyState title="Nothing here" /> : (
        <div className="flex flex-col gap-2">
          {list.map((r) => (
            <div key={r.id} className="flex min-w-0 flex-wrap items-center gap-4 rounded-md border border-line bg-panel p-3">
              {(tab === "loadouts" || tab === "dmz_posts") && (
                <a href={publicUrl("screenshots", (r as Loadout).screenshot_path)} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={publicUrl("screenshots", (r as Loadout).screenshot_path)} alt="" className="h-16 w-28 rounded object-cover" loading="lazy" />
                </a>
              )}
              <div className="min-w-0 flex-1">
                <Row tab={tab} r={r} />
                <p className="mt-1 font-mono text-[11px] text-muted">@{r.profiles?.username ?? "?"} · {timeAgo(r.created_at)}</p>
              </div>
              <ConfirmButton onConfirm={() => remove(r)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ tab, r }: { tab: Tab; r: AnyRow }) {
  if (tab === "loadouts") { const l = r as Loadout; return <p className="font-semibold [overflow-wrap:anywhere]">{l.weapons?.name} · {l.title} <Chip className="ml-1">{l.vote_count} votes</Chip></p>; }
  if (tab === "clips") {
    const c = r as Clip; const link = safeHttpUrl(c.url);
    return <p className="font-semibold [overflow-wrap:anywhere]">{c.title} {c.video_path ? <a className="ml-1 text-accent hover:underline" href={publicUrl("clips", c.video_path)} target="_blank" rel="noopener noreferrer">video</a> : link ? <a className="ml-1 text-accent hover:underline" href={link} target="_blank" rel="noopener noreferrer">link</a> : null}</p>;
  }
  if (tab === "posts") { const x = r as Post; return <p className="font-semibold [overflow-wrap:anywhere]"><a href={`/posts/${x.id}`} target="_blank" className="hover:text-accent">{x.title}</a> <Chip className="ml-1">{x.category}</Chip> <span className="font-normal text-muted">· {x.vote_count} votes · {x.comment_count} replies</span></p>; }
  if (tab === "dmz_posts") { const d = r as DmzPost; return <p className="font-semibold [overflow-wrap:anywhere]">{d.title} <Chip className="ml-1">{d.kind}</Chip> <span className="font-normal text-muted">· {d.resolved ? "done" : "open"}{d.contact ? ` · ${d.contact}` : ""}</span></p>; }
  if (tab === "clans") { const c = r as Clan; return <p className="font-semibold [overflow-wrap:anywhere]">{c.tag && `[${c.tag}] `}{c.name} <span className="font-normal text-muted">· {c.region} · {c.contact}</span></p>; }
  const p = r as LfgPost;
  return <p className="font-semibold [overflow-wrap:anywhere]">{p.mode} · need {p.need} <span className="font-normal text-muted">· {p.note} · {new Date(p.expires_at) > new Date() ? "live" : "expired"}</span></p>;
}
