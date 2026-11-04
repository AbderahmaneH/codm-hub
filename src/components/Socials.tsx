import { Instagram, MessageCircle, Twitch, Twitter, Youtube } from "lucide-react";
import type { Socials as S } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.6-2.6 2.6 2.6 0 0 1 3.36-2.49V9.65a5.7 5.7 0 0 0-.76-.05 5.7 5.7 0 0 0-5.7 5.7 5.7 5.7 0 0 0 5.7 5.7 5.7 5.7 0 0 0 5.7-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.26-1.48z" />
    </svg>
  );
}

type Key = keyof S;

/** Handles only, never URLs: the link is always built here, so a profile can't point anywhere else. */
export const SOCIALS: { key: Key; label: string; icon: React.ComponentType<{ className?: string }>; url?: (h: string) => string; pattern: RegExp; hint: string }[] = [
  { key: "tiktok", label: "TikTok", icon: TikTokIcon, url: (h) => `https://www.tiktok.com/@${h}`, pattern: /^[A-Za-z0-9._]{2,24}$/, hint: "your TikTok @handle" },
  { key: "youtube", label: "YouTube", icon: Youtube, url: (h) => `https://www.youtube.com/@${h}`, pattern: /^[A-Za-z0-9._-]{3,30}$/, hint: "your YouTube @handle" },
  { key: "instagram", label: "Instagram", icon: Instagram, url: (h) => `https://www.instagram.com/${h}`, pattern: /^[A-Za-z0-9._]{1,30}$/, hint: "your Instagram username" },
  { key: "twitch", label: "Twitch", icon: Twitch, url: (h) => `https://www.twitch.tv/${h}`, pattern: /^[A-Za-z0-9_]{4,25}$/, hint: "your Twitch username" },
  { key: "x_handle", label: "X", icon: Twitter, url: (h) => `https://x.com/${h}`, pattern: /^[A-Za-z0-9_]{1,15}$/, hint: "your X @handle" },
  { key: "discord", label: "Discord", icon: MessageCircle, pattern: /^[a-z0-9._]{2,32}$/, hint: "your Discord username" },
];

/** Accepts "@name", "name" or a pasted profile link and returns just the handle. */
export function cleanHandle(v: string) {
  let h = v.trim();
  try { if (/^https?:\/\//i.test(h)) h = new URL(h).pathname.split("/").filter(Boolean)[0] ?? ""; } catch { /* keep as typed */ }
  return h.replace(/^@/, "");
}

export function SocialLinks({ p, size = "md", className }: { p: Partial<S>; size?: "sm" | "md"; className?: string }) {
  const list = SOCIALS.filter((s) => p[s.key] && s.pattern.test(p[s.key]!));
  if (!list.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {list.map((s) => {
        const h = p[s.key]!;
        const cls = cn("inline-flex items-center gap-1.5 rounded border border-line bg-panel2 font-mono text-muted transition-colors hover:border-accent/60 hover:text-accent",
          size === "sm" ? "h-7 px-2 text-[11px]" : "h-9 px-3 text-xs");
        const body = <><s.icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} /><span className="max-w-[140px] truncate">{s.key === "discord" ? h : `@${h}`}</span></>;
        return s.url
          ? <a key={s.key} href={s.url(h)} target="_blank" rel="noopener noreferrer nofollow" className={cls} aria-label={`${s.label}: ${h}`}>{body}</a>
          : <span key={s.key} className={cls} title={`${s.label} username`}>{body}</span>;
      })}
    </div>
  );
}
