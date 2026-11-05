"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Crown, Shield } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useContent, useSite } from "@/components/SiteProvider";
import { Chip, EmptyState, PageHeader, Skeleton } from "@/components/ui";
import { SocialLinks, TikTokIcon } from "@/components/Socials";
import { Reveal } from "@/components/Reveal";
import type { Profile } from "@/lib/types";
import { cn, safeHttpUrl } from "@/lib/utils";

type Member = Pick<Profile, "id" | "username" | "ign" | "clan_tag" | "rank" | "region" | "main_weapon" | "bio" | "role" | "staff_title" | "team_order"
  | "tiktok" | "instagram" | "youtube" | "twitch" | "x_handle" | "discord">;

const COLS = "id, username, ign, clan_tag, rank, region, main_weapon, bio, role, staff_title, team_order, tiktok, instagram, youtube, twitch, x_handle, discord";

export default function TeamPage() {
  const site = useSite();
  const content = useContent();
  const [team, setTeam] = useState<Member[] | null>(null);
  useEffect(() => {
    supabaseBrowser().from("profiles").select(COLS).in("role", ["admin", "dev"]).eq("banned", false)
      .order("team_order").order("created_at").limit(50)
      .then(({ data }: { data: Member[] | null }) => setTeam(data ?? []));
  }, []);
  const [lead, ...rest] = team ?? [];
  const discord = safeHttpUrl(site.discord_url);

  return (
    <div className="wrap flex flex-col gap-10 py-12">
      <PageHeader page="team" eyebrow="Command staff" title="The team">
        The people running {site.name}. Follow them, catch their tournament streams on TikTok, or reach out to collab.
      </PageHeader>

      {team === null ? <div className="flex flex-col gap-4"><Skeleton className="h-64" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Skeleton className="h-56" /><Skeleton className="h-56" /><Skeleton className="h-56" /></div></div>
        : !lead ? <EmptyState title="Team coming soon" />
        : (
          <>
            <MemberCard m={lead} featured />
            {rest.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((m, i) => <Reveal key={m.id} delay={i * 0.06} className="flex"><MemberCard m={m} /></Reveal>)}
              </div>
            )}
          </>
        )}

      <Reveal>
        <section className="bracket flex flex-col items-start gap-4 border border-line bg-panel p-6 sm:flex-row sm:items-center sm:p-8">
          <TikTokIcon className="h-10 w-10 shrink-0 text-accent" />
          <div className="flex-1">
            <h2 className="h-display text-2xl">{content.text("team.cta_title")}</h2>
            <p className="mt-1 text-muted">{content.text("team.cta_text")}</p>
          </div>
          {discord && <a href={discord} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 shrink-0 items-center rounded bg-accent px-5 font-display font-bold uppercase tracking-[.12em] text-[#1b1300] hover:brightness-110">Contact us</a>}
        </section>
      </Reveal>
    </div>
  );
}

function MemberCard({ m, featured }: { m: Member; featured?: boolean }) {
  const name = m.ign || m.username;
  const title = m.staff_title || (m.role === "admin" ? "Admin" : "Dev");
  return (
    <motion.article initial={featured ? { opacity: 0, y: 20 } : false} animate={{ opacity: 1, y: 0 }}
      className={cn("group relative flex w-full min-w-0 flex-col gap-4 overflow-hidden rounded-md border bg-panel p-5 transition-colors hover:border-accent/50",
        featured ? "bracket border-accent/40 sm:flex-row sm:items-center sm:gap-8 sm:p-8" : "border-line")}>
      {featured && <div aria-hidden className="grid-bg pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_20%_50%,black,transparent_70%)]" />}
      <div className={cn("relative grid shrink-0 place-items-center rounded-md bg-accent/15 font-display font-extrabold text-accent", featured ? "h-28 w-28 text-6xl sm:h-36 sm:w-36 sm:text-7xl" : "h-16 w-16 text-3xl")}>
        {name.slice(0, 1).toUpperCase()}
        <span className="absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-full border-2 border-panel bg-accent text-[#1b1300]">
          {featured ? <Crown className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
        </span>
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="eyebrow">{title}</p>
          <h2 className={cn("h-display mt-1 [overflow-wrap:anywhere]", featured ? "text-4xl sm:text-5xl" : "text-2xl")}>
            {m.clan_tag && <span className="text-accent">[{m.clan_tag}] </span>}{name}
          </h2>
          <p className="text-xs text-muted">@{m.username}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {m.rank && <Chip tone="accent">{m.rank}</Chip>}{m.region && <Chip>{m.region}</Chip>}{m.main_weapon && <Chip>Main: {m.main_weapon}</Chip>}
        </div>
        {m.bio && <p className={cn("text-sm text-muted [overflow-wrap:anywhere]", !featured && "line-clamp-3")}>{m.bio}</p>}
        <SocialLinks p={m} className="mt-auto" />
      </div>
    </motion.article>
  );
}
