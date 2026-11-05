"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PenLine, Search } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, ConfirmButton, EmptyState, Field, Input, Modal, PageHeader, Select, SkeletonGrid, Textarea } from "@/components/ui";
import { LoginPrompt } from "@/components/LoginPrompt";
import { PostCard } from "@/components/PostCard";
import { Stagger, StaggerItem } from "@/components/Reveal";
import { useMyVotes } from "@/lib/hooks";
import { POST_CATEGORIES, type Post } from "@/lib/types";
import { author, friendlyError } from "@/lib/utils";

const PAGE = 25;

export default function PostsPage() {
  const { user, profile, isStaff } = useAuth();
  const { voted, toggle } = useMyVotes("post_votes", "post_id", user?.id);
  const [items, setItems] = useState<Post[] | null>(null);
  const [more, setMore] = useState(false);
  const [f, setF] = useState({ category: "", sort: "new", q: "" });
  const [open, setOpen] = useState(false);

  const load = useCallback(async (offset = 0) => {
    let q = supabaseBrowser().from("posts").select(`*, ${author("posts")}`);
    if (f.category) q = q.eq("category", f.category);
    const term = f.q.trim().replace(/[%_,()]/g, "");
    if (term) q = q.or(`title.ilike.%${term}%,body.ilike.%${term}%`);
    q = f.sort === "top" ? q.order("vote_count", { ascending: false }).order("created_at", { ascending: false })
      : f.sort === "active" ? q.order("comment_count", { ascending: false }).order("created_at", { ascending: false })
      : q.order("created_at", { ascending: false });
    const { data, error } = await q.range(offset, offset + PAGE - 1);
    if (error) { toast.error(friendlyError(error)); setItems((p) => p ?? []); return; }
    const rows = (data as Post[]) ?? [];
    setItems((prev) => (offset === 0 ? rows : [...(prev ?? []), ...rows]));
    setMore(rows.length === PAGE);
  }, [f]);

  useEffect(() => { setItems(null); const t = setTimeout(() => load(0), f.q ? 300 : 0); return () => clearTimeout(t); }, [load, f.q]);

  async function remove(p: Post) {
    const { error } = await supabaseBrowser().from("posts").delete().eq("id", p.id);
    if (error) { toast.error(friendlyError(error)); return; }
    setItems((x) => (x ?? []).filter((r) => r.id !== p.id));
    toast.success("Post deleted.");
  }

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader page="posts" eyebrow="Comms channel" title="Community posts"
        actions={user && !profile?.banned ? <Button onClick={() => setOpen(true)}><PenLine className="h-4 w-4" />New post</Button> : undefined}>
        Ask questions, share guides, argue about the meta. Upvote the posts worth reading.
      </PageHeader>
      {!user && <LoginPrompt action="write posts, reply and upvote" />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input placeholder="Search posts" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} className="pl-9" aria-label="Search posts" />
        </div>
        <Select aria-label="Sort" className="w-auto" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}
          options={[{ value: "new", label: "Newest" }, { value: "top", label: "Most upvoted" }, { value: "active", label: "Most replies" }]} />
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {["", ...POST_CATEGORIES].map((c) => (
          <button key={c || "all"} onClick={() => setF({ ...f, category: c })}
            className={`chip shrink-0 cursor-pointer py-1.5 transition-colors ${f.category === c ? "border-accent bg-accent/10 text-accent" : "hover:text-fg"}`}>{c || "All"}</button>
        ))}
      </div>

      {items === null ? (
        <div className="flex flex-col gap-3"><SkeletonGrid n={5} h="h-36" /></div>
      ) : items.length === 0 ? (
        <EmptyState title="No posts yet" action={user ? <Button onClick={() => setOpen(true)}>Write the first one</Button> : undefined}>
          Start a discussion, ask for help with a build, or share a guide.
        </EmptyState>
      ) : (
        <Stagger className="flex flex-col gap-3">
          {items.map((p) => (
            <StaggerItem key={p.id}>
              <PostCard p={p} voted={voted.has(p.id)}
                onVote={(v, n) => { toggle(p.id, v); setItems((x) => (x ?? []).map((r) => (r.id === p.id ? { ...r, vote_count: n } : r))); }}
                actions={(user?.id === p.user_id || isStaff) ? <ConfirmButton onConfirm={() => remove(p)} /> : undefined} />
            </StaggerItem>
          ))}
        </Stagger>
      )}
      {more && <div className="flex justify-center"><Button variant="outline" onClick={() => load(items?.length ?? 0)}>Load more</Button></div>}

      <NewPost open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function NewPost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const [f, setF] = useState({ category: "Discussion", title: "", body: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true); setError("");
    const { data, error } = await supabaseBrowser().from("posts")
      .insert({ category: f.category, title: f.title.trim(), body: f.body.trim(), user_id: user.id }).select("id").single();
    setBusy(false);
    if (error) return setError(friendlyError(error));
    toast.success("Posted.");
    setF({ category: "Discussion", title: "", body: "" });
    router.push(`/posts/${(data as { id: string }).id}`);
  }

  return (
    <Modal open={open} onClose={onClose} title="New post">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field label="Category"><Select options={[...POST_CATEGORIES]} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
          <Field label="Title"><Input required minLength={3} maxLength={120} placeholder="e.g. Is the BAL-27 better than the Grav for ranked?" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        </div>
        <Field label="Post" hint={`${f.body.length}/5000`}>
          <Textarea required maxLength={5000} rows={8} placeholder="Write your post" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        </Field>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Post</Button></div>
      </form>
    </Modal>
  );
}
