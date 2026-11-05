"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AdminHeader, AdminOnly } from "@/components/admin/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Field, Input, Skeleton } from "@/components/ui";
import type { SiteSettings } from "@/lib/types";
import { friendlyError } from "@/lib/utils";

export default function AdminSettings() {
  const { isAdmin } = useAuth();
  const router = useRouter();
  const [f, setF] = useState<SiteSettings | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabaseBrowser().from("site_settings").select("*").eq("id", 1).maybeSingle()
      .then(({ data }: { data: SiteSettings | null }) => setF({ name: "CODM Hub", tagline: "", discord_url: null, announcement: null, show_players: false, ...(data ?? {}) }));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    const discord = f.discord_url?.trim() || null;
    if (discord && !discord.startsWith("https://")) return toast.error("The Discord link must start with https://");
    setBusy(true);
    const { error } = await supabaseBrowser().from("site_settings").update({
      name: f.name.trim(), tagline: f.tagline.trim(), discord_url: discord, announcement: f.announcement?.trim() || null, show_players: f.show_players, updated_at: new Date().toISOString(),
    }).eq("id", 1);
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    await fetch("/api/revalidate", { method: "POST" }).catch(() => {});
    toast.success("Settings saved.");
    router.refresh();
  }

  if (!isAdmin) return <AdminOnly>Only admins can change site settings.</AdminOnly>;
  if (!f) return <Skeleton className="h-80" />;

  return (
    <div className="max-w-2xl">
      <AdminHeader title="Site settings">Your community&apos;s name and links, shown across the site.</AdminHeader>
      <form onSubmit={save} className="panel bracket flex flex-col gap-4 p-6">
        <Field label="Community name"><Input required maxLength={40} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Tagline"><Input maxLength={200} value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field>
        <Field label="Discord invite link"><Input type="url" placeholder="https://discord.gg/…" value={f.discord_url ?? ""} onChange={(e) => setF({ ...f, discord_url: e.target.value })} /></Field>
        <Field label="Announcement banner" hint="Shown at the top of the home page. Leave empty to hide it."><Input maxLength={200} value={f.announcement ?? ""} onChange={(e) => setF({ ...f, announcement: e.target.value })} /></Field>
        <label className="flex cursor-pointer items-start gap-3 rounded border border-line bg-bg p-3">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" checked={f.show_players} onChange={(e) => setF({ ...f, show_players: e.target.checked })} />
          <span><span className="font-semibold">Show the Players directory</span><span className="block text-sm text-muted">Off by default. When off, the Players page is hidden from the menu and only staff can open it.</span></span>
        </label>
        <Button type="submit" loading={busy} className="self-start">Save settings</Button>
      </form>
    </div>
  );
}
