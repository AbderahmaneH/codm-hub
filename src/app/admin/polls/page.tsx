"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, Skeleton } from "@/components/ui";
import type { Poll } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

export default function AdminPolls() {
  const [rows, setRows] = useState<Poll[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().from("polls").select("*, poll_votes(*)").order("created_at", { ascending: false });
    if (error) toast.error(friendlyError(error));
    setRows((data as Poll[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggle(p: Poll) {
    const { error } = await supabaseBrowser().from("polls").update({ active: !p.active }).eq("id", p.id);
    if (error) toast.error(friendlyError(error)); else load();
  }
  async function remove(p: Poll) {
    const { error } = await supabaseBrowser().from("polls").delete().eq("id", p.id);
    if (error) toast.error(friendlyError(error)); else load();
  }

  return (
    <div>
      <AdminHeader title="Polls" actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New poll</Button>}>Create polls, close them when you have your answer, and see the results.</AdminHeader>
      {rows === null ? <Skeleton className="h-64" /> : rows.length === 0 ? <EmptyState title="No polls yet" action={<Button onClick={() => setOpen(true)}>Create one</Button>} /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((p) => {
            const votes = p.poll_votes ?? [];
            return (
              <div key={p.id} className="panel flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3"><h3 className="font-display text-lg font-bold uppercase">{p.question}</h3><Chip tone={p.active ? "good" : "muted"}>{p.active ? "Open" : "Closed"}</Chip></div>
                {p.options.map((o, i) => {
                  const n = votes.filter((v) => v.option_index === i).length;
                  const pct = votes.length ? Math.round((n / votes.length) * 100) : 0;
                  return (
                    <div key={i} className="text-sm">
                      <div className="mb-1 flex justify-between"><span>{o}</span><span className="font-mono tabular text-muted">{n} · {pct}%</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-panel2"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
                <div className="mt-2 flex items-center gap-2 border-t border-dashed border-line pt-3">
                  <span className="font-mono text-xs text-muted">{votes.length} votes</span>
                  <span className="ml-auto flex gap-2"><Button size="sm" variant="outline" onClick={() => toggle(p)}>{p.active ? "Close poll" : "Reopen"}</Button><ConfirmButton onConfirm={() => remove(p)} /></span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <NewPoll open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />
    </div>
  );
}

function NewPoll({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const options = opts.map((o) => o.trim()).filter(Boolean);
    if (options.length < 2) return toast.error("Add at least two options.");
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return toast.error("Options must be different.");
    setBusy(true);
    const { error } = await supabaseBrowser().from("polls").insert({ question: q.trim(), options });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success("Poll created.");
    setQ(""); setOpts(["", ""]); onDone();
  }
  return (
    <Modal open={open} onClose={onClose} title="New poll">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Question"><Input required minLength={3} maxLength={140} placeholder="Best AR this season?" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <div className="flex flex-col gap-2">
          <span className="label">Options (2–8)</span>
          {opts.map((o, i) => (
            <div key={i} className="flex gap-2">
              <Input maxLength={60} placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Option ${i + 1}`} />
              {opts.length > 2 && <button type="button" onClick={() => setOpts(opts.filter((_, j) => j !== i))} className="rounded border border-line px-2.5 text-muted hover:text-bad" aria-label="Remove option"><Trash2 className="h-4 w-4" /></button>}
            </div>
          ))}
          {opts.length < 8 && <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setOpts([...opts, ""])}><Plus className="h-3.5 w-3.5" />Add option</Button>}
        </div>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Create poll</Button></div>
      </form>
    </Modal>
  );
}
