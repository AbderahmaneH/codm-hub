"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid } from "@/components/ui";
import { ClipCard } from "@/components/ClipCard";
import { LoginPrompt } from "@/components/LoginPrompt";
import { FileDrop } from "@/components/FileDrop";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { useMyVotes } from "@/lib/hooks";
import { CLIP_MAX_SECONDS, MAX_CLIP_MB, MAX_CLIP_RAW_MB } from "@/lib/constants";
import { canCompressVideo, compressVideo, probeVideo, type VideoInfo } from "@/lib/media";
import type { Clip } from "@/lib/types";
import { author, friendlyError, removeMedia, safeHttpUrl, uploadMedia } from "@/lib/utils";

export default function ClipsPage() {
  const { user, profile, isStaff } = useAuth();
  const { voted, toggle } = useMyVotes("clip_votes", "clip_id", user?.id);
  const [items, setItems] = useState<Clip[] | null>(null);
  const [sort, setSort] = useState("top");
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    let q = supabaseBrowser().from("clips").select(`*, ${author("clips")}`);
    q = sort === "new" ? q.order("created_at", { ascending: false }) : q.order("vote_count", { ascending: false }).order("created_at", { ascending: false });
    const { data, error } = await q.limit(60);
    if (error) toast.error(friendlyError(error));
    setItems((data as Clip[]) ?? []);
  }, [sort]);
  useEffect(() => { load(); }, [load]);

  const weekAgo = Date.now() - 7 * 864e5;
  const star = (items ?? []).filter((c) => new Date(c.created_at).getTime() > weekAgo).sort((a, b) => b.vote_count - a.vote_count)[0];

  async function remove(c: Clip) {
    const { error } = await supabaseBrowser().from("clips").delete().eq("id", c.id);
    if (error) return toast.error(friendlyError(error));
    await removeMedia("clips", c.video_path);
    setItems((p) => (p ?? []).filter((x) => x.id !== c.id));
  }

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="clips" eyebrow="Highlights" title="Clips"
        actions={user && !profile?.banned ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Share a clip</Button> : undefined}>
        Upload a clip of up to 30 seconds or link a YouTube or TikTok video. The most upvoted clip of the last 7 days becomes Clip of the Week.
      </PageHeader>
      {!user && <LoginPrompt action="share clips and vote" />}
      <Select aria-label="Sort" className="w-auto self-start" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: "top", label: "Most upvoted" }, { value: "new", label: "Newest" }]} />
      {items === null ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><SkeletonGrid h="h-80" /></div>
        : items.length === 0 ? <EmptyState title="No clips yet" action={user ? <Button onClick={() => setOpen(true)}>Share the first clip</Button> : undefined}>Share your best play.</EmptyState>
        : (
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <StaggerItem key={c.id} className="flex"><div className="flex w-full">
                <ClipCard c={c} star={star?.id === c.id} voted={voted.has(c.id)}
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
  const [tab, setTab] = useState<"upload" | "link">("upload");
  const [f, setF] = useState({ title: "", url: "", weapon: "", mode: "Multiplayer" });
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [start, setStart] = useState(0);
  const [error, setError] = useState("");
  const [stage, setStage] = useState<"" | "compress" | "upload">("");
  const [progress, setProgress] = useState(0);

  async function pick(fl: File | null, err?: string) {
    setFile(fl); setInfo(null); setStart(0); setError(err ?? "");
    if (!fl) return;
    try { setInfo(await probeVideo(fl)); } catch (e) { setFile(null); setError((e as Error).message); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError("");
    const url = tab === "link" ? safeHttpUrl(f.url.trim()) : null;
    if (tab === "link" && !url?.startsWith("https://")) return setError("Paste a full link starting with https://");
    if (tab === "upload" && (!file || !info)) return setError("Choose a video file to upload.");
    let path = "";
    let duration: number | null = null;
    try {
      if (tab === "upload" && file && info) {
        const small = file.size <= MAX_CLIP_MB * 1024 * 1024 && info.duration <= CLIP_MAX_SECONDS && file.type !== "video/quicktime";
        let out = file;
        if (canCompressVideo()) {
          setStage("compress"); setProgress(0);
          try {
            out = await compressVideo(file, start, setProgress);
            // A clip that was already small and short may come out bigger; keep the smaller one
            if (small && start === 0 && out.size > file.size) out = file;
          } catch (err) {
            if (!small) throw err;
          }
        } else if (!small) {
          throw new Error(`This browser can't compress video. Trim the clip to ${CLIP_MAX_SECONDS} seconds and under ${MAX_CLIP_MB} MB (MP4 or WebM), or paste a YouTube/TikTok link instead.`);
        }
        duration = Math.min(CLIP_MAX_SECONDS, info.duration - start);
        setStage("upload");
        path = await uploadMedia("clips", user.id, out);
      }
      const { error } = await supabaseBrowser().from("clips").insert({
        title: f.title.trim(), url, video_path: path || null, duration_s: duration ? Math.round(duration * 10) / 10 : null,
        weapon: f.weapon.trim() || null, mode: f.mode, user_id: user.id,
      });
      if (error) throw error;
      toast.success("Clip shared.");
      setF({ title: "", url: "", weapon: "", mode: "Multiplayer" }); setFile(null); setInfo(null);
      onDone();
    } catch (err) {
      if (path) await removeMedia("clips", path);
      setError(friendlyError(err));
    } finally { setStage(""); }
  }

  const tooLong = !!info && info.duration > CLIP_MAX_SECONDS + 0.5;
  const busy = stage !== "";

  return (
    <Modal open={open} onClose={() => { if (!busy) onClose(); }} title="Share a clip">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 rounded border border-line p-1">
          {(["upload", "link"] as const).map((t) => (
            <button type="button" key={t} disabled={busy} onClick={() => setTab(t)} className={`rounded py-2 font-display text-sm font-bold uppercase tracking-[.12em] ${tab === t ? "bg-accent text-[#1b1300]" : "text-muted"}`}>{t === "upload" ? "Upload video" : "Paste link"}</button>
          ))}
        </div>
        {tab === "upload" ? (
          <>
            <FileDrop kind="video" file={file} maxMb={MAX_CLIP_RAW_MB} onFile={pick} />
            <p className="-mt-2 text-xs text-muted">Clips are up to {CLIP_MAX_SECONDS} seconds and get compressed on your device before uploading.</p>
            {info && tooLong && (
              <Field label={`Pick your ${CLIP_MAX_SECONDS} seconds`} hint={`${fmt(start)} – ${fmt(Math.min(info.duration, start + CLIP_MAX_SECONDS))} of ${fmt(info.duration)}`}>
                <input type="range" min={0} max={Math.max(0, Math.floor(info.duration - CLIP_MAX_SECONDS))} step={1} value={start} disabled={busy}
                  onChange={(e) => setStart(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" aria-label="Clip start time" />
              </Field>
            )}
          </>
        ) : <Field label="Link"><Input type="url" placeholder="https://www.tiktok.com/@you/video/…" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>}
        <Field label="Title"><Input required minLength={2} maxLength={80} placeholder="1v4 clutch on Firing Range" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weapon (optional)"><Input maxLength={40} value={f.weapon} onChange={(e) => setF({ ...f, weapon: e.target.value })} /></Field>
          <Field label="Mode"><Select options={["Multiplayer", "Battle Royale"]} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} /></Field>
        </div>
        {stage === "compress" && (
          <div className="flex flex-col gap-1.5" role="status">
            <div className="flex justify-between font-mono text-xs text-muted"><span>Compressing… keep this screen open</span><span>{Math.round(progress * 100)}%</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-panel2"><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${progress * 100}%` }} /></div>
          </div>
        )}
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" loading={busy}>{stage === "compress" ? "Compressing…" : stage === "upload" ? "Uploading…" : "Share clip"}</Button>
        </div>
      </form>
    </Modal>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
