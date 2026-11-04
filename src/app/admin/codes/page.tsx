"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Flag, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader, Tabs } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, ConfirmButton, EmptyState, Field, Input, Modal, Select, Skeleton } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { WeaponSelect } from "@/components/WeaponSelect";
import { useWeapons } from "@/lib/hooks";
import { CODE_PATTERN, MODES } from "@/lib/constants";
import type { LoadoutCode } from "@/lib/types";
import { friendlyError, timeAgo } from "@/lib/utils";

type Tab = "pending" | "reported" | "approved" | "rejected";
type Row = LoadoutCode & { code_reports?: { reason: string | null }[] };

export default function AdminCodes() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [add, setAdd] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().from("loadout_codes")
      .select("*, weapons(name, category), profiles!loadout_codes_user_id_fkey(username, ign, clan_tag), code_reports(reason)")
      .order("created_at", { ascending: false }).limit(1000);
    if (error) toast.error(friendlyError(error));
    setRows((data as Row[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    pending: rows?.filter((r) => r.status === "pending").length ?? 0,
    reported: rows?.filter((r) => r.report_count > 0).length ?? 0,
    approved: rows?.filter((r) => r.status === "approved").length ?? 0,
    rejected: rows?.filter((r) => r.status === "rejected").length ?? 0,
  }), [rows]);

  const list = (rows ?? []).filter((r) => (tab === "reported" ? r.report_count > 0 : r.status === tab))
    .filter((r) => !q || `${r.code} ${r.weapons?.name} ${r.profiles?.username}`.toLowerCase().includes(q.toLowerCase()));

  async function setStatus(r: Row, status: LoadoutCode["status"]) {
    setRows((p) => (p ?? []).map((x) => (x.id === r.id ? { ...x, status, report_count: status === "approved" ? 0 : x.report_count } : x)));
    const { error } = await supabaseBrowser().from("loadout_codes").update({ status }).eq("id", r.id);
    if (error) { toast.error(friendlyError(error)); load(); } else toast.success(status === "approved" ? "Approved. It's live in the generator." : status === "rejected" ? "Rejected." : "Moved back to review.");
  }
  async function clearReports(r: Row) {
    const { error } = await supabaseBrowser().from("loadout_codes").update({ report_count: 0 }).eq("id", r.id);
    if (error) toast.error(friendlyError(error)); else { toast.success("Reports cleared."); load(); }
  }
  async function remove(r: Row) {
    const { error } = await supabaseBrowser().from("loadout_codes").delete().eq("id", r.id);
    if (error) toast.error(friendlyError(error)); else setRows((p) => (p ?? []).filter((x) => x.id !== r.id));
  }

  return (
    <div>
      <AdminHeader title="Loadout codes" actions={<Button onClick={() => setAdd(true)}><Plus className="h-4 w-4" />Add code</Button>}>
        Test each code with Gunsmith → Import in CODM before approving. Only approved codes appear in the generator. A code with 3 reports goes back to review automatically.
      </AdminHeader>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: "pending", label: "Waiting", count: counts.pending },
        { value: "reported", label: "Reported", count: counts.reported },
        { value: "approved", label: "Approved", count: counts.approved },
        { value: "rejected", label: "Rejected", count: counts.rejected },
      ]} />
      <div className="relative mb-4 max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search code, weapon or user" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search codes" /></div>

      {rows === null ? <Skeleton className="h-80" /> : list.length === 0 ? <EmptyState title="Nothing here">{tab === "pending" ? "No codes waiting for review." : "No codes in this list."}</EmptyState> : (
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-panel2 text-left"><tr>{["Code", "Weapon", "Mode", "Submitted", "Reports", "Actions"].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className="border-t border-line align-top hover:bg-panel/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2"><code className="font-mono text-accent">{r.code}</code><CopyButton text={r.code} label="Copy" /></div>
                    {r.note && <p className="mt-1 max-w-xs text-xs text-muted">{r.note}</p>}
                  </td>
                  <td className="px-4 py-3 font-semibold">{r.weapons?.name}<p className="text-xs font-normal text-muted">{r.weapons?.category}</p></td>
                  <td className="px-4 py-3 text-muted">{r.mode}</td>
                  <td className="px-4 py-3 text-muted">@{r.profiles?.username}<p className="font-mono text-[11px]">{timeAgo(r.created_at)}</p></td>
                  <td className="px-4 py-3">{r.report_count > 0 ? <Chip tone="bad"><Flag className="h-3 w-3" />{r.report_count}</Chip> : <span className="text-muted">—</span>}
                    {r.code_reports?.filter((x) => x.reason).slice(0, 2).map((x, i) => <p key={i} className="mt-1 text-xs text-muted">“{x.reason}”</p>)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {r.status !== "approved" && <Button size="sm" onClick={() => setStatus(r, "approved")}><Check className="h-3.5 w-3.5" />Approve</Button>}
                      {r.status !== "rejected" && <Button size="sm" variant="outline" onClick={() => setStatus(r, "rejected")}><X className="h-3.5 w-3.5" />Reject</Button>}
                      {r.report_count > 0 && <Button size="sm" variant="ghost" onClick={() => clearReports(r)}>Clear reports</Button>}
                      <ConfirmButton onConfirm={() => remove(r)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddCode open={add} onClose={() => setAdd(false)} onDone={() => { setAdd(false); load(); }} />
    </div>
  );
}

function AddCode({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const { weapons } = useWeapons();
  const [f, setF] = useState({ weapon: "", code: "", mode: "Multiplayer", note: "" });
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const code = f.code.trim();
    if (!CODE_PATTERN.test(code)) return toast.error("That doesn't look like a loadout code (e.g. AK117-1C2C5E6A9A).");
    setBusy(true);
    const { error } = await supabaseBrowser().from("loadout_codes").insert({ weapon_id: Number(f.weapon), code, mode: f.mode, note: f.note.trim() || null, status: "approved", user_id: user.id });
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "That code is already in the library." : friendlyError(error));
    toast.success("Code added and live.");
    setF({ weapon: "", code: "", mode: "Multiplayer", note: "" });
    onDone();
  }
  return (
    <Modal open={open} onClose={onClose} title="Add a tested code">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-muted">Codes you add here go live immediately, so only add codes you have imported successfully.</p>
        <Field label="Loadout code"><Input required className="font-mono uppercase" placeholder="AK117-1C2C5E6A9A" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Weapon"><WeaponSelect weapons={weapons} required value={f.weapon} onChange={(v) => setF({ ...f, weapon: v })} /></Field>
          <Field label="Mode"><Select options={MODES} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })} /></Field>
        </div>
        <Field label="Note (optional)"><Input maxLength={160} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Add code</Button></div>
      </form>
    </Modal>
  );
}
