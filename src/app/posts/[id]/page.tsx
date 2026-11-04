"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Skeleton, Textarea } from "@/components/ui";
import { Byline } from "@/components/Author";
import { LoginPrompt } from "@/components/LoginPrompt";
import { VoteButton } from "@/components/VoteButton";
import { CATEGORY_TONE } from "@/components/PostCard";
import { useMyVotes } from "@/lib/hooks";
import type { Post, PostComment } from "@/lib/types";
import { author, friendlyError } from "@/lib/utils";

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, profile, isStaff } = useAuth();
  const { voted, toggle } = useMyVotes("post_votes", "post_id", user?.id);
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const loadComments = useCallback(async () => {
    const { data } = await supabaseBrowser().from("post_comments").select(`*, ${author("post_comments")}`).eq("post_id", id).order("created_at").limit(500);
    setComments((data as PostComment[]) ?? []);
  }, [id]);

  useEffect(() => {
    supabaseBrowser().from("posts").select(`*, ${author("posts")}`).eq("id", id).maybeSingle()
      .then(({ data }: { data: Post | null }) => setPost(data));
    loadComments();
  }, [id, loadComments]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !reply.trim()) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("post_comments").insert({ post_id: id, body: reply.trim(), user_id: user.id });
    setBusy(false);
    if (error) { toast.error(friendlyError(error)); return; }
    setReply("");
    setPost((p) => (p ? { ...p, comment_count: p.comment_count + 1 } : p));
    loadComments();
  }

  async function removePost() {
    const { error } = await supabaseBrowser().from("posts").delete().eq("id", id);
    if (error) { toast.error(friendlyError(error)); return; }
    toast.success("Post deleted.");
    router.push("/posts");
  }

  async function removeComment(c: PostComment) {
    const { error } = await supabaseBrowser().from("post_comments").delete().eq("id", c.id);
    if (error) { toast.error(friendlyError(error)); return; }
    setComments((x) => (x ?? []).filter((r) => r.id !== c.id));
    setPost((p) => (p ? { ...p, comment_count: Math.max(0, p.comment_count - 1) } : p));
  }

  return (
    <div className="wrap flex max-w-3xl flex-col gap-6 py-10">
      <Link href="/posts" className="inline-flex items-center gap-2 self-start font-mono text-xs uppercase tracking-[.14em] text-muted hover:text-accent"><ArrowLeft className="h-4 w-4" />All posts</Link>

      {post === undefined ? <Skeleton className="h-64" /> : post === null ? (
        <EmptyState title="Post not found">It may have been deleted.</EmptyState>
      ) : (
        <motion.article initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="bracket flex flex-col gap-4 border border-line bg-panel p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2"><Chip tone={CATEGORY_TONE[post.category]}>{post.category}</Chip><Byline p={post.profiles} at={post.created_at} /></div>
          <h1 className="h-display text-3xl [overflow-wrap:anywhere] sm:text-4xl">{post.title}</h1>
          <p className="whitespace-pre-wrap text-[16px] leading-relaxed [overflow-wrap:anywhere]">{post.body}</p>
          <div className="flex items-center gap-3 border-t border-dashed border-line pt-4">
            <VoteButton table="post_votes" column="post_id" id={post.id} count={post.vote_count} voted={voted.has(post.id)}
              onChange={(v, n) => { toggle(post.id, v); setPost({ ...post, vote_count: n }); }} />
            <span className="font-mono text-xs text-muted">{post.comment_count} {post.comment_count === 1 ? "reply" : "replies"}</span>
            {(user?.id === post.user_id || isStaff) && <span className="ml-auto"><ConfirmButton onConfirm={removePost} /></span>}
          </div>
        </motion.article>
      )}

      {post && (
        <section className="flex flex-col gap-3">
          <h2 className="h-display text-2xl">Replies</h2>
          {user && !profile?.banned ? (
            <form onSubmit={send} className="flex flex-col gap-2">
              <Textarea rows={3} maxLength={1000} placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} aria-label="Reply" />
              <Button type="submit" loading={busy} disabled={!reply.trim()} className="self-end"><Send className="h-4 w-4" />Reply</Button>
            </form>
          ) : !user ? <LoginPrompt action="reply to posts" /> : null}

          {comments === null ? <Skeleton className="h-24" /> : comments.length === 0 ? (
            <p className="rounded-md border border-dashed border-line p-6 text-center text-sm text-muted">No replies yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {comments.map((c) => (
                  <motion.li key={c.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col gap-2 rounded-md border border-line bg-panel p-4">
                    <div className="flex items-center gap-2"><Byline p={c.profiles} at={c.created_at} />
                      {(user?.id === c.user_id || isStaff) && <span className="ml-auto"><ConfirmButton onConfirm={() => removeComment(c)} /></span>}</div>
                    <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{c.body}</p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
