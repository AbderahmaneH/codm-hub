export type Role = "user" | "dev" | "admin";

export interface Profile {
  id: string;
  username: string;
  ign: string | null;
  codm_uid: string | null;
  rank: string | null;
  region: string | null;
  main_mode: string | null;
  main_weapon: string | null;
  clan_tag: string | null;
  bio: string | null;
  role: Role;
  banned: boolean;
  created_at: string;
  tiktok: string | null; instagram: string | null; youtube: string | null; twitch: string | null; x_handle: string | null; discord: string | null;
  staff_title: string | null; team_order: number;
}

export type Socials = Pick<Profile, "tiktok" | "instagram" | "youtube" | "twitch" | "x_handle" | "discord">;

export type Author = Pick<Profile, "username" | "ign" | "clan_tag">;

export interface Weapon { id: number; name: string; category: string; active: boolean }

export interface Loadout {
  id: string; user_id: string; weapon_id: number; title: string; mode: string; playstyle: string;
  notes: string | null; screenshot_path: string; vote_count: number; created_at: string;
  weapons?: Pick<Weapon, "name" | "category"> | null;
  profiles?: Author | null;
}

export interface LoadoutCode {
  id: string; user_id: string; weapon_id: number; code: string; mode: string; note: string | null;
  status: "pending" | "approved" | "rejected"; report_count: number; created_at: string;
  weapons?: Pick<Weapon, "name" | "category"> | null;
  profiles?: Author | null;
}

export interface TierList { season: string | null; tier_s: string[]; tier_a: string[]; tier_b: string[]; tier_c: string[]; tier_d: string[]; updated_at: string }

export interface Clan {
  id: string; user_id: string; name: string; tag: string | null; region: string; min_rank: string; focus: string;
  languages: string | null; contact: string; about: string | null; recruiting: boolean; created_at: string;
  profiles?: Author | null;
}

export interface LfgPost {
  id: string; user_id: string; mode: string; rank: string; need: number; region: string; play_time: string | null;
  contact: string; note: string | null; created_at: string; expires_at: string; profiles?: Author | null;
}

export interface Clip {
  id: string; user_id: string; title: string; url: string | null; video_path: string | null; weapon: string | null;
  mode: string; vote_count: number; duration_s: number | null; created_at: string; expires_at?: string; profiles?: Author | null;
}

export interface Tournament {
  id: string; name: string; mode: string | null; starts_at: string | null; slots: number; prize: string | null;
  rules: string | null; status: "open" | "closed" | "finished"; winner: string | null; created_at: string;
  host_id: string | null; live_on_tiktok: boolean;
  host?: (Author & { tiktok: string | null; staff_title: string | null }) | null;
  tournament_entries?: Entry[];
}
export interface Entry { id: string; tournament_id: string; user_id: string; team_name: string; created_at: string }

export interface Poll { id: string; question: string; options: string[]; active: boolean; created_at: string; poll_votes?: PollVote[] }
export interface PollVote { poll_id: string; user_id: string; option_index: number }

export interface SiteSettings { name: string; tagline: string; discord_url: string | null; announcement: string | null; show_players: boolean }

export const POST_CATEGORIES = ["Discussion", "Question", "Guide", "News", "Off-topic"] as const;
export interface Post {
  id: string; user_id: string; category: (typeof POST_CATEGORIES)[number]; title: string; body: string;
  vote_count: number; comment_count: number; created_at: string; profiles?: Author | null;
}
export interface PostComment { id: string; post_id: string; user_id: string; body: string; created_at: string; profiles?: Author | null }

export interface DmzPost {
  id: string; user_id: string; kind: "Trade" | "Show off" | "Squad up"; title: string; offering: string | null; wanted: string | null;
  details: string | null; contact: string | null; screenshot_path: string; resolved: boolean; created_at: string; profiles?: Author | null;
}
