import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

/**
 * Supabase pauses free projects after 7 days without activity. Vercel Cron calls this once a day
 * (see vercel.json) and it runs one real database query, which counts as activity. It also
 * deletes clips older than 7 days.
 * If CRON_SECRET is set in Vercel, only Vercel's cron (which sends it) can call this.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await sb.from("site_settings").select("id").eq("id", 1).maybeSingle();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 502 });
  // Daily housekeeping: clips are only kept for 7 days
  const { data: purged } = await sb.rpc("purge_expired_clips");
  return NextResponse.json({ ok: true, purgedClips: purged ?? 0, at: new Date().toISOString() });
}
