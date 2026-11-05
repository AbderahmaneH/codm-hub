"use client";

import { useLists } from "@/lib/hooks";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useAuth } from "@/components/AuthProvider";
import { Button, Chip, Field, Input, PageHeader, Select, Skeleton, Textarea } from "@/components/ui";
import { friendlyError } from "@/lib/utils";
import { SOCIALS, SocialLinks, cleanHandle } from "@/components/Socials";
import type { Socials } from "@/lib/types";

const NO_SOCIALS: Record<keyof Socials, string> = { tiktok: "", youtube: "", instagram: "", twitch: "", x_handle: "", discord: "" };

export default function ProfilePage() {
  const L = useLists();
  const { user, profile, refreshProfile, loading } = useAuth();
  const [f, setF] = useState({ username: "", ign: "", codm_uid: "", rank: "", region: "", main_mode: "", main_weapon: "", clan_tag: "", bio: "" });
  const [busy, setBusy] = useState(false);
  const [soc, setSoc] = useState(NO_SOCIALS);

  useEffect(() => {
    if (profile) setF({ username: profile.username, ign: profile.ign ?? "", codm_uid: profile.codm_uid ?? "", rank: profile.rank ?? "", region: profile.region ?? "", main_mode: profile.main_mode ?? "", main_weapon: profile.main_weapon ?? "", clan_tag: profile.clan_tag ?? "", bio: profile.bio ?? "" });
    if (profile) setSoc(Object.fromEntries(SOCIALS.map((s) => [s.key, profile[s.key] ?? ""])) as typeof NO_SOCIALS);
  }, [profile]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!/^[A-Za-z0-9_]{3,20}$/.test(f.username)) return toast.error("Username must be 3–20 letters, numbers or underscores.");
    if (f.codm_uid && !/^\d{1,24}$/.test(f.codm_uid)) return toast.error("CODM UID should contain numbers only.");
    const handles = Object.fromEntries(SOCIALS.map((s) => [s.key, cleanHandle(soc[s.key]) || null])) as Record<keyof Socials, string | null>;
    const bad = SOCIALS.find((s) => handles[s.key] && !s.pattern.test(handles[s.key]!));
    if (bad) return toast.error(`That doesn't look like ${bad.hint}.`);
    if (handles.discord) handles.discord = handles.discord.toLowerCase();
    setBusy(true);
    const nul = (v: string) => v.trim() || null;
    const { error } = await supabaseBrowser().from("profiles").update({
      username: f.username.trim(), ign: nul(f.ign), codm_uid: nul(f.codm_uid), rank: nul(f.rank), region: nul(f.region),
      main_mode: nul(f.main_mode), main_weapon: nul(f.main_weapon), clan_tag: nul(f.clan_tag.toUpperCase()), bio: nul(f.bio), ...handles,
    }).eq("id", user.id);
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "That username is taken." : friendlyError(error));
    await refreshProfile();
    toast.success("Profile saved.");
  }

  if (loading || !profile) return <div className="wrap py-12"><Skeleton className="h-96" /></div>;

  return (
    <div className="wrap flex flex-col gap-8 py-12">
      <PageHeader eyebrow="Player card" title="My profile">Your card shows on the Players roster and next to everything you post.</PageHeader>
      {profile.banned && <p className="rounded border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">Your account is suspended. You can browse, but you can&apos;t post. Contact an admin if you think this is a mistake.</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <form onSubmit={save} className="panel bracket grid gap-4 p-6 sm:grid-cols-2">
          <Field label="Username"><Input required maxLength={20} value={f.username} onChange={set("username")} /></Field>
          <Field label="In-game name"><Input maxLength={24} value={f.ign} onChange={set("ign")} /></Field>
          <Field label="CODM UID (optional)" hint="Numbers only. Shown publicly so friends can add you."><Input inputMode="numeric" maxLength={24} value={f.codm_uid} onChange={set("codm_uid")} /></Field>
          <Field label="Rank"><Select options={L.ranks} placeholder="Choose rank" value={f.rank} onChange={set("rank")} /></Field>
          <Field label="Region"><Select options={L.regions} placeholder="Choose region" value={f.region} onChange={set("region")} /></Field>
          <Field label="Main mode"><Select options={["Multiplayer", "Battle Royale", "Both"]} placeholder="Choose mode" value={f.main_mode} onChange={set("main_mode")} /></Field>
          <Field label="Main weapon"><Input maxLength={30} value={f.main_weapon} onChange={set("main_weapon")} /></Field>
          <Field label="Clan tag"><Input maxLength={8} className="uppercase" value={f.clan_tag} onChange={set("clan_tag")} /></Field>
          <Field label="Bio" className="sm:col-span-2"><Textarea maxLength={280} value={f.bio} onChange={set("bio")} /></Field>
          <div className="flex flex-col gap-1 border-t border-dashed border-line pt-4 sm:col-span-2">
            <span className="font-display text-lg font-bold uppercase tracking-wide">Socials</span>
            <span className="text-xs text-muted">Type your handle or paste your profile link. Shown on your player card.</span>
          </div>
          {SOCIALS.map((s) => (
            <Field key={s.key} label={s.label}>
              <div className="relative">
                <s.icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input className="pl-9" maxLength={120} placeholder={s.key === "discord" ? "username" : "@handle"} value={soc[s.key]} onChange={(e) => setSoc({ ...soc, [s.key]: e.target.value })} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              </div>
            </Field>
          ))}
          <div className="sm:col-span-2"><Button type="submit" loading={busy}>Save profile</Button></div>
        </form>
        <aside className="panel flex h-fit flex-col gap-4 p-5">
          <span className="label">Preview</span>
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-14 place-items-center rounded bg-accent/15 font-display text-2xl font-extrabold text-accent">{(f.ign || f.username || "?").slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0"><p className="truncate font-display text-xl font-bold uppercase">{f.clan_tag && <span className="text-accent">[{f.clan_tag.toUpperCase()}] </span>}{f.ign || f.username}</p><p className="text-xs text-muted">@{f.username}</p></div>
          </div>
          <div className="flex flex-wrap gap-1.5">{f.rank && <Chip tone="accent">{f.rank}</Chip>}{profile.role !== "user" && <Chip tone="heat">{profile.role}</Chip>}{f.region && <Chip>{f.region}</Chip>}</div>
          <SocialLinks p={Object.fromEntries(SOCIALS.map((s) => [s.key, cleanHandle(soc[s.key])]))} size="sm" />
          <p className="text-xs text-muted">Signed in as {user?.email}</p>
        </aside>
      </div>
    </div>
  );
}
