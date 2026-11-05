"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid } from "@/components/ui";
import { ClipCard, parseTikTok } from "@/components/ClipCard";
import { TikTokIcon } from "@/components/Socials";
import { LoginPrompt } from "@/components/LoginPrompt";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { useMyVotes } from "@/lib/hooks";
import type { Clip } from "@/lib/types";
import { author, friendlyError } from "@/lib/utils";

export default function ClipsPage() {
  const { user, profile, isStaff } = useAuth();
  const { voted, toggle } = useMyVotes("clip_votes", "clip_id", user?.id);
  const [items, setItems] = useState<Clip[] | null>(null);
  const [sort, setSort] = useState("top");
  const [open, setOpen] = useState(false);

  // Expired clips (older than 7 days) are hidden by the database and deleted daily
  const load = useCallback(async () => {
    let q = supabaseBrowser().from("clips").select(`*, ${author("clips")}`);
    q = sort === "new" ? q.order("created_at", { ascending: false }) : q.order("vote_count", { ascending: false }).order("created_at", { ascending: false });
    const { data, error } = await q.limit(60);
    if (error) toast.error(friendlyError(error));
    setItems((data as Clip[]) ?? []);
  }, [sort]);
  useEffect(() => { load(); }, [load]);

  const star = [...(items ?? [])].sort((a, b) => b.vote_count - a.vote_count)[0];

  async function remove(c: Clip) {
    const { error } = await supabaseBrowser().from("clips").delete().eq("id", c.id);
    if (error) { toast.error(friendlyError(error)); return; }
    setItems((p) => (p ?? []).filter((x) => x.id !== c.id));
  }

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="clips" eyebrow="Highlights" title="Clips"
        actions={user && !profile?.banned ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Share a clip</Button> : undefined}>
        Share your best play from TikTok and watch it right here. Clips stay up for 7 days; the most upvoted one is Clip of the Week.
      </PageHeader>
      {!user && <LoginPrompt action="share clips and vote" />}
      <Select aria-label="Sort" className="w-auto self-start" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: "top", label: "Most upvoted" }, { value: "new", label: "Newest" }]} />
      {items === null ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-96" /></div>
        : items.length === 0 ? <EmptyState title="No clips this week" action={user ? <Button onClick={() => setOpen(true)}>Share the first clip</Button> : undefined}>Post a TikTok of your best play.</EmptyState>
        : (
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <StaggerItem key={c.id} className="flex"><div className="flex w-full">
                <ClipCard c={c} star={star?.id === c.id && c.vote_count > 0} voted={voted.has(c.id)}
                  onVote={(v, n) => { toggle(c.id, v); setItems((p) => (p ?? []).map((x) => (x.id === c.id ? { ...x, vote_count: n } : x))); }}
                  actions={(user?.id === c.user_id || isStaff) ? <ConfirmButton onConfirm={() => remove(c)} /> : undefined} />
              </div></StaggerItem>
            ))}
          </Stagger>
        )}
      <ShareClip open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />
    </div>
  );
}

function ShareClip({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [f, setF] = useState({ title: "", url: "", weapon: "", mode: "Multiplayer" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const t = parseTikTok(f.url);
    if (!t) return setError("Paste a TikTok video link, like https://www.tiktok.com/@you/video/123… or https://vm.tiktok.com/…");
    setBusy(true); setError("");
    const { error } = await supabaseBrowser().from("clips").insert({ title: f.title.trim(), url: t.url, weapon: f.weapon.trim() || null, mode: f.mode, user_id: user.id });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    toast.success("Clip shared. It stays up for 7 days.");
    setF({ title: "", url: "", weapon: "", mode: "Multiplayer" });
    onDone();
  }

  return (
    <Modal open={open} onClose={onClose} title="Share a clip">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="TikTok link" hint="On TikTok: Share → Copy link.">
          <div className="relative">
            <TikTokIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" type="url" required inputMode="url" placeholder="https://www.tiktok.com/@you/video/…" value={f.url}
              onChange={(e) => setF({ ...f, url: e.target.value })} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
        </Field>
        <Field label="Title"><Input required minLength={2} maxLength={80} placeholder="1v4 clutch on Firing Range" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weapon (optional)"><Input maxLength={40} value={f.weapon} onChange={(e) => setF({ ...f, weapon: e.target.value })} /></Field>
          <Field label="Mode"><Select options={["Multiplayer", "Battle Royale"]} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} /></Field>
        </div>
        <p className="text-xs text-muted">Clips are removed automatically after 7 days.</p>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Share clip</Button></div>
      </form>
    </Modal>
  );
}
