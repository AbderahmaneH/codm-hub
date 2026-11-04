"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader } from "@/components/admin/AdminShell";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, Select, Skeleton, Textarea } from "@/components/ui";
import { TOURNAMENT_SELECT, tournamentState } from "@/components/TournamentCard";
import type { Tournament } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

const EMPTY = { name: "", mode: "", starts_at: "", slots: "16", prize: "", rules: "", status: "open", winner: "", host_id: "", live_on_tiktok: false };
type Staff = { id: string; username: string; ign: string | null; tiktok: string | null };

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminTournaments() {
  const [rows, setRows] = useState<Tournament[] | null>(null);
  const [edit, setEdit] = useState<Tournament | "new" | null>(null);
  const [entriesOf, setEntriesOf] = useState<Tournament | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().from("tournaments").select(TOURNAMENT_SELECT).order("created_at", { ascending: false });
    if (error) toast.error(friendlyError(error));
    const list = (data as Tournament[]) ?? [];
    setRows(list);
    setEntriesOf((cur) => (cur ? list.find((t) => t.id === cur.id) ?? null : null));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(t: Tournament) {
    const { error } = await supabaseBrowser().from("tournaments").delete().eq("id", t.id);
    if (error) toast.error(friendlyError(error)); else { toast.success("Tournament deleted."); load(); }
  }
  async function removeEntry(id: string) {
    const { error } = await supabaseBrowser().from("tournament_entries").delete().eq("id", id);
    if (error) toast.error(friendlyError(error)); else load();
  }

  return (
    <div>
      <AdminHeader title="Tournaments" actions={<Button onClick={() => setEdit("new")}><Plus className="h-4 w-4" />New tournament</Button>}>
        Create events, close registration, remove teams and record the winner.
      </AdminHeader>
      {rows === null ? <Skeleton className="h-64" /> : rows.length === 0 ? <EmptyState title="No tournaments yet" action={<Button onClick={() => setEdit("new")}>Create the first one</Button>} /> : (
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-panel2 text-left"><tr>{["Tournament", "Starts", "Teams", "Status", ""].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((t) => {
                const st = tournamentState(t);
                return (
                  <tr key={t.id} className="border-t border-line hover:bg-panel/60">
                    <td className="px-4 py-3"><p className="font-semibold">{t.name}</p><p className="text-xs text-muted">{t.mode}{t.winner && ` · Winner: ${t.winner}`}{t.host && ` · Host: ${t.host.ign || t.host.username}${t.live_on_tiktok ? " (TikTok live)" : ""}`}</p></td>
                    <td className="px-4 py-3 text-muted">{t.starts_at ? new Date(t.starts_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "TBA"}</td>
                    <td className="px-4 py-3 tabular"><button className="text-accent hover:underline" onClick={() => setEntriesOf(t)}>{t.tournament_entries?.length ?? 0}/{t.slots}</button></td>
                    <td className="px-4 py-3"><Chip tone={st.tone}>{st.label}</Chip></td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setEdit(t)}>Edit</Button><ConfirmButton onConfirm={() => remove(t)} /></div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TournamentForm value={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />

      <Modal open={!!entriesOf} onClose={() => setEntriesOf(null)} title={`Teams · ${entriesOf?.name ?? ""}`}>
        {entriesOf && (entriesOf.tournament_entries?.length ? (
          <ul className="flex flex-col gap-2">
            {entriesOf.tournament_entries.map((e, i) => (
              <li key={e.id} className="flex items-center gap-3 rounded border border-line px-3 py-2">
                <span className="w-6 font-mono text-xs text-muted">{i + 1}</span>
                <span className="flex-1 font-semibold">{e.team_name}</span>
                <span className="font-mono text-[11px] text-muted">{new Date(e.created_at).toLocaleDateString()}</span>
                <ConfirmButton onConfirm={() => removeEntry(e.id)}>Remove</ConfirmButton>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">No teams registered yet.</p>)}
      </Modal>
    </div>
  );
}

function TournamentForm({ value, onClose, onDone }: { value: Tournament | "new" | null; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState<Staff[]>([]);
  useEffect(() => {
    if (!value) return;
    supabaseBrowser().from("profiles").select("id, username, ign, tiktok").in("role", ["admin", "dev"]).eq("banned", false).order("username")
      .then(({ data }: { data: Staff[] | null }) => setStaff(data ?? []));
  }, [value]);
  const host = staff.find((s) => s.id === f.host_id);
  useEffect(() => {
    if (value && value !== "new") setF({ name: value.name, mode: value.mode ?? "", starts_at: toLocalInput(value.starts_at), slots: String(value.slots), prize: value.prize ?? "", rules: value.rules ?? "", status: value.status, winner: value.winner ?? "", host_id: value.host_id ?? "", live_on_tiktok: value.live_on_tiktok });
    else setF(EMPTY);
  }, [value]);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const row = {
      name: f.name.trim(), mode: f.mode.trim() || null, starts_at: f.starts_at ? new Date(f.starts_at).toISOString() : null,
      slots: Number(f.slots), prize: f.prize.trim() || null, rules: f.rules.trim() || null,
      status: f.winner.trim() ? "finished" : f.status, winner: f.winner.trim() || null,
      host_id: f.host_id || null, live_on_tiktok: !!f.host_id && f.live_on_tiktok,
    };
    const sb = supabaseBrowser();
    const { error } = value === "new" ? await sb.from("tournaments").insert(row) : await sb.from("tournaments").update(row).eq("id", (value as Tournament).id);
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(value === "new" ? "Tournament created." : "Tournament saved.");
    onDone();
  }

  return (
    <Modal open={!!value} onClose={onClose} title={value === "new" ? "New tournament" : "Edit tournament"}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2"><Input required minLength={2} maxLength={80} value={f.name} onChange={set("name")} /></Field>
        <Field label="Format"><Input maxLength={60} placeholder="5v5 Search & Destroy" value={f.mode} onChange={set("mode")} /></Field>
        <Field label="Date & time (your timezone)"><Input type="datetime-local" value={f.starts_at} onChange={set("starts_at")} /></Field>
        <Field label="Team slots"><Input type="number" min={2} max={256} required value={f.slots} onChange={set("slots")} /></Field>
        <Field label="Prize"><Input maxLength={80} value={f.prize} onChange={set("prize")} /></Field>
        <Field label="Registration"><Select options={[{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }, { value: "finished", label: "Finished" }]} value={f.status} onChange={set("status")} /></Field>
        <Field label="Winner" hint="Setting a winner marks the tournament finished."><Input maxLength={40} value={f.winner} onChange={set("winner")} /></Field>
        <Field label="Host">
          <Select options={staff.map((s) => ({ value: s.id, label: `${s.ign || s.username}${s.tiktok ? ` (@${s.tiktok})` : ""}` }))} placeholder="No host" value={f.host_id}
            onChange={(e) => setF({ ...f, host_id: e.target.value, live_on_tiktok: e.target.value ? f.live_on_tiktok : false })} />
        </Field>
        <label className={`flex items-start gap-3 rounded border border-line bg-bg p-3 ${f.host_id ? "cursor-pointer" : "opacity-50"}`}>
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" disabled={!f.host_id} checked={f.live_on_tiktok} onChange={(e) => setF({ ...f, live_on_tiktok: e.target.checked })} />
          <span><span className="font-semibold">Streamed live on TikTok</span>
            <span className="block text-xs text-muted">{host && !host.tiktok ? "This host has no TikTok handle on their profile yet, so no link will show." : "Shows a Watch live button that opens the host's TikTok live."}</span></span>
        </label>
        <Field label="Rules & format" className="sm:col-span-2"><Textarea maxLength={3000} className="min-h-[140px]" value={f.rules} onChange={set("rules")} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </Modal>
  );
}
