import { clsx, type ClassValue } from "clsx";
import { supabaseBrowser } from "./supabase/client";
import { compressImage } from "./media";

export const cn = (...v: ClassValue[]) => clsx(v);

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function publicUrl(bucket: "screenshots" | "clips", path: string) {
  return supabaseBrowser().storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export function safeHttpUrl(u: string | null | undefined) {
  if (!u) return null;
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : null;
  } catch {
    return null;
  }
}

/** Turn a Supabase / Postgres error into a sentence a player understands. */
export function friendlyError(e: unknown): string {
  const err = e as { message?: string; code?: string } | null;
  const msg = err?.message ?? "";
  if (err?.code === "23505") return "That already exists. Try a different name or code.";
  if (err?.code === "42501" || /row-level security/i.test(msg)) return "Not allowed. You may have reached your upload limit (delete some old posts), or your account may be suspended.";
  if (err?.code === "23514") return "Some fields are too long or in the wrong format. Check them and try again.";
  if (/JWT|not authenticated/i.test(msg)) return "Your session expired. Log in again.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Couldn't reach the server. Check your connection and try again.";
  return msg || "Something went wrong. Try again.";
}

const MEDIA_EXT: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "video/mp4": "mp4", "video/webm": "webm" };

export async function uploadMedia(bucket: "screenshots" | "clips", userId: string, input: File) {
  // Screenshots are always re-encoded: smaller, metadata stripped, and only real images get through
  const file = bucket === "screenshots" ? await compressImage(input) : input;
  const ext = MEDIA_EXT[file.type];
  if (!ext) throw new Error("That file type isn't allowed.");
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabaseBrowser().storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}

export async function removeMedia(bucket: "screenshots" | "clips", path: string | null | undefined) {
  if (!path) return;
  await supabaseBrowser().storage.from(bucket).remove([path]);
}

/**
 * Author embed for a table's user_id. The foreign key is named because the vote and comment
 * tables also link posts/loadouts/clips to profiles, which makes a bare `profiles(...)` ambiguous.
 */
export const author = (table: string) => `profiles!${table}_user_id_fkey(username, ign, clan_tag)`;
export const displayName = (p?: { username: string; ign: string | null } | null) => p?.ign || p?.username || "Player";
