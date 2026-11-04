import type { SiteSettings } from "./types";

export const RANKS = ["Rookie", "Veteran", "Elite", "Pro", "Master", "Grandmaster", "Legendary"];
export const REGIONS = ["North Africa", "Middle East", "Europe", "Sub-Saharan Africa", "North America", "Latin America", "South Asia", "Southeast Asia", "East Asia", "Oceania"];
export const MODES = ["Multiplayer", "Battle Royale", "Both"];
export const PLAYSTYLES = ["Aggressive", "All-round", "Long range", "Support", "Objective"];
export const CATEGORIES = ["Assault rifle", "SMG", "Sniper", "Marksman", "LMG", "Shotgun", "Pistol", "Launcher", "Melee"];
export const CLAN_FOCUS = ["Ranked MP", "Battle Royale", "Competitive / scrims", "Casual"];
export const LFG_MODES = ["MP Ranked", "BR Ranked", "MP Casual", "BR Casual", "Scrims", "Events"];
export const TIERS = [
  { key: "tier_s", label: "S", color: "#ff5f57" },
  { key: "tier_a", label: "A", color: "#ffb21c" },
  { key: "tier_b", label: "B", color: "#e5d84a" },
  { key: "tier_c", label: "C", color: "#7fd36b" },
  { key: "tier_d", label: "D", color: "#6cc0ff" },
] as const;

/** Loose shape of an in-game share code, e.g. AK117-1C2C5E6A9A. Staff still verify each code in-game. */
export const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]*-[A-Za-z0-9]{4,}$/;
/** Upload limits after compression (must match the storage bucket limits in schema.sql). */
export const MAX_SCREENSHOT_MB = 5;
export const MAX_CLIP_MB = 25;
/** Largest original file people can pick; it gets compressed before upload. */
export const MAX_SCREENSHOT_RAW_MB = 30;
export const MAX_CLIP_RAW_MB = 500;
export const CLIP_MAX_SECONDS = 30;

/** Used until the site_settings row loads, or if it can't. Lives here (not in a client file) so server code can read it. */
export const DEFAULT_SITE: SiteSettings = { name: "CODM Hub", tagline: "Loadouts, clans, scrims and highlights from our squad.", discord_url: null, announcement: null, show_players: false };
