"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader, AdminOnly } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, Input, Select, Skeleton } from "@/components/ui";
import type { Profile, Role } from "@/lib/types";
import { friendlyError, timeAgo } from "@/lib/utils";

type U = Profile & { email?: string; last_sign_in_at?: string | null; email_confirmed_at?: string | null };

export default function AdminUsers() {
  const { isAdmin, user } = useAuth();
  const [rows, setRows] = useState<U[] | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const load = useCallback(async () => {
    const sb = supabaseBrowser();
    const [{ data: profiles, error }, { data: auth }] = await Promise.all([
      sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(2000),
      sb.rpc("admin_list_users"),
    ]);
    if (error) toast.error(friendlyError(error));
    const byId = new Map(((auth ?? []) as { id: string; email: string; last_sign_in_at: string | null; email_confirmed_at: string | null }[]).map((a) => [a.id, a]));
    setRows(((profiles as Profile[]) ?? []).map((p) => ({ ...p, ...byId.get(p.id), id: p.id })));
  }, []);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  async function update(u: U, patch: Partial<Pick<Profile, "role" | "banned" | "staff_title" | "team_order">>) {
    if (u.id === user?.id && (patch.role && patch.role !== "admin" || patch.banned)) return toast.error("You can't demote or ban yourself.");
    const { error } = await supabaseBrowser().from("profiles").update(patch).eq("id", u.id);
    if (error) return toast.error(friendlyError(error));
    toast.success(patch.banned !== undefined ? (patch.banned ? `@${u.username} banned.` : `@${u.username} unbanned.`) : patch.role ? `@${u.username} is now ${patch.role}.` : "Team page updated.");
    setRows((p) => (p ?? []).map((x) => (x.id === u.id ? { ...x, ...patch } : x)));
  }

  if (!isAdmin) return <AdminOnly>Only admins can manage users and roles.</AdminOnly>;

  const list = (rows ?? []).filter((u) => (!roleFilter || (roleFilter === "banned" ? u.banned : u.role === roleFilter)) &&
    (!q || `${u.username} ${u.ign ?? ""} ${u.email ?? ""}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div>
      <AdminHeader title="Users & roles">
        Devs can moderate posts, approve codes and manage tournaments, polls, weapons and the tier list. Admins can also manage people and site settings. Banned users can browse but can&apos;t post.
        Admins and devs appear on the public Team page: give them a title, and set order 0 on yourself to get the big featured card.
      </AdminHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-60"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" placeholder="Search username or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" /></div>
        <Select aria-label="Filter" className="w-auto" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} options={[{ value: "admin", label: "Admins" }, { value: "dev", label: "Devs" }, { value: "user", label: "Users" }, { value: "banned", label: "Banned" }]} placeholder="Everyone" />
      </div>
      {rows === null ? <Skeleton className="h-96" /> : (
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-panel2 text-left"><tr>{["Player", "Email", "Joined", "Last seen", "Role", "Team page title · order", ""].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-t border-line hover:bg-panel/60">
                  <td className="px-4 py-3"><p className="font-semibold">@{u.username}</p><p className="text-xs text-muted">{u.ign}{u.rank && ` · ${u.rank}`}</p></td>
                  <td className="px-4 py-3 text-muted">{u.email ?? "—"}{u.email && !u.email_confirmed_at && <Chip className="ml-2">Unconfirmed</Chip>}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : "—"}</td>
                  <td className="px-4 py-3">
                    <select className="field h-9 w-28 py-1" value={u.role} onChange={(e) => update(u, { role: e.target.value as Role })} aria-label={`Role for ${u.username}`}>
                      <option value="user">User</option><option value="dev">Dev</option><option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== "user" ? (
                      <div className="flex gap-2">
                        <input className="field h-9 w-44 py-1 text-sm" maxLength={40} placeholder={u.role === "admin" ? "e.g. CEO & Founder" : "e.g. Tournament host"} defaultValue={u.staff_title ?? ""}
                          aria-label={`Team title for ${u.username}`} onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (u.staff_title ?? null)) update(u, { staff_title: v }); }} />
                        <input className="field h-9 w-16 py-1 text-sm" type="number" min={0} max={1000} defaultValue={u.team_order} title="Lower shows first. The first person gets the big card."
                          aria-label={`Team order for ${u.username}`} onBlur={(e) => { const v = Math.max(0, Math.min(1000, Number(e.target.value) || 0)); if (v !== u.team_order) update(u, { team_order: v }); }} />
                      </div>
                    ) : <span className="text-xs text-muted">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.banned ? <Button size="sm" variant="outline" onClick={() => update(u, { banned: false })}>Unban</Button>
                      : <Button size="sm" variant="danger" onClick={() => update(u, { banned: true })} disabled={u.id === user?.id}>Ban</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
